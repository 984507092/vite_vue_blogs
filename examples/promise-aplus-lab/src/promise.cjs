function adopt(promise, value, fulfill, reject) {
  if (promise === value) {
    reject(new TypeError('A promise cannot resolve to itself'));
    return;
  }
  if ((typeof value === 'object' && value !== null) || typeof value === 'function') {
    let then;
    try { then = value.then; }
    catch (error) { reject(error); return; }
    if (typeof then === 'function') {
      queueMicrotask(() => {
        let called = false;
        try {
          Reflect.apply(then, value, [
            next => {
              if (called) return;
              called = true;
              adopt(promise, next, fulfill, reject);
            },
            reason => {
              if (called) return;
              called = true;
              reject(reason);
            },
          ]);
        } catch (error) {
          if (!called) { called = true; reject(error); }
        }
      });
      return;
    }
  }
  fulfill(value);
}

class CoursePromise {
  #state = 'pending';
  #result;
  #reactions = [];

  constructor(executor) {
    if (typeof executor !== 'function') throw new TypeError('executor must be callable');
    let locked = false;
    const resolve = value => {
      if (locked) return;
      locked = true;
      adopt(this, value, result => this.#settle('fulfilled', result),
        reason => this.#settle('rejected', reason));
    };
    const reject = reason => {
      if (locked) return;
      locked = true;
      this.#settle('rejected', reason);
    };
    try { executor(resolve, reject); }
    catch (error) { reject(error); }
  }

  #settle(state, result) {
    if (this.#state !== 'pending') return;
    this.#state = state;
    this.#result = result;
    this.#flush();
  }

  #flush() {
    if (this.#state === 'pending') return;
    for (const reaction of this.#reactions.splice(0)) {
      queueMicrotask(() => {
        const callback = this.#state === 'fulfilled' ? reaction.onFulfilled : reaction.onRejected;
        if (typeof callback !== 'function') {
          (this.#state === 'fulfilled' ? reaction.resolve : reaction.reject)(this.#result);
          return;
        }
        try { reaction.resolve(Reflect.apply(callback, undefined, [this.#result])); }
        catch (error) { reaction.reject(error); }
      });
    }
  }

  then(onFulfilled, onRejected) {
    return new CoursePromise((resolve, reject) => {
      this.#reactions.push({ onFulfilled, onRejected, resolve, reject });
      this.#flush();
    });
  }

  catch(onRejected) { return this.then(undefined, onRejected); }

  finally(callback) {
    if (typeof callback !== 'function') return this.then(callback, callback);
    return this.then(
      value => CoursePromise.resolve(callback()).then(() => value),
      reason => CoursePromise.resolve(callback()).then(() => { throw reason; }),
    );
  }

  static resolve(value) {
    if (value instanceof CoursePromise) return value;
    return new CoursePromise(resolve => resolve(value));
  }

  static reject(reason) {
    return new CoursePromise((resolve, reject) => reject(reason));
  }

  static all(iterable) {
    return new CoursePromise((resolve, reject) => {
      const values = [...iterable];
      const results = new Array(values.length);
      if (values.length === 0) { resolve(results); return; }
      let remaining = values.length;
      values.forEach((value, index) => CoursePromise.resolve(value).then(result => {
        results[index] = result;
        remaining -= 1;
        if (remaining === 0) resolve(results);
      }, reject));
    });
  }

  static allSettled(iterable) {
    return new CoursePromise((resolve, reject) => {
      const tasks = [...iterable].map(value => CoursePromise.resolve(value).then(
        result => ({ status: 'fulfilled', value: result }),
        reason => ({ status: 'rejected', reason }),
      ));
      CoursePromise.all(tasks).then(resolve, reject);
    });
  }

  static race(iterable) {
    return new CoursePromise((resolve, reject) => {
      for (const value of iterable) CoursePromise.resolve(value).then(resolve, reject);
    });
  }

  static any(iterable) {
    return new CoursePromise((resolve, reject) => {
      const values = [...iterable];
      const errors = new Array(values.length);
      if (values.length === 0) { reject(new AggregateError(errors, 'All promises were rejected')); return; }
      let remaining = values.length;
      values.forEach((value, index) => CoursePromise.resolve(value).then(resolve, reason => {
        errors[index] = reason;
        remaining -= 1;
        if (remaining === 0) reject(new AggregateError(errors, 'All promises were rejected'));
      }));
    });
  }
}

module.exports = { CoursePromise };
