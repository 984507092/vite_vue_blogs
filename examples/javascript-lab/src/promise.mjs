function adopt(promise, value, resolve, reject) {
  if (promise === value) return reject(new TypeError('不能解析为自身'));
  if ((typeof value === 'object' && value !== null) || typeof value === 'function') {
    let then;
    try { then = value.then; } catch (error) { reject(error); return; }
    if (typeof then === 'function') {
      let settled = false;
      try {
        then.call(value, next => {
          if (settled) return;
          settled = true;
          adopt(promise, next, resolve, reject);
        }, error => {
          if (settled) return;
          settled = true;
          reject(error);
        });
      } catch (error) {
        if (!settled) reject(error);
      }
      return;
    }
  }
  resolve(value);
}

export class LearningPromise {
  constructor(executor) {
    if (typeof executor !== 'function') throw new TypeError('executor必须是函数');
    this.state = 'pending';
    this.value = undefined;
    this.handlers = [];
    let locked = false;
    const settle = (state, value) => {
      if (this.state !== 'pending') return;
      this.state = state;
      this.value = value;
      this.flush();
    };
    const resolve = value => {
      if (locked) return;
      locked = true;
      adopt(this, value, next => settle('fulfilled', next), error => settle('rejected', error));
    };
    const reject = error => {
      if (locked) return;
      locked = true;
      settle('rejected', error);
    };
    try { executor(resolve, reject); } catch (error) { reject(error); }
  }

  flush() {
    if (this.state === 'pending') return;
    for (const handler of this.handlers.splice(0)) {
      queueMicrotask(() => {
        const callback = this.state === 'fulfilled' ? handler.fulfilled : handler.rejected;
        if (typeof callback !== 'function') {
          (this.state === 'fulfilled' ? handler.resolve : handler.reject)(this.value);
          return;
        }
        try { handler.resolve(callback(this.value)); } catch (error) { handler.reject(error); }
      });
    }
  }

  then(fulfilled, rejected) {
    return new LearningPromise((resolve, reject) => {
      this.handlers.push({ fulfilled, rejected, resolve, reject });
      this.flush();
    });
  }

  catch(rejected) { return this.then(undefined, rejected); }

  finally(callback) {
    if (typeof callback !== 'function') return this.then(callback, callback);
    return this.then(value => LearningPromise.resolve(callback()).then(() => value),
      error => LearningPromise.resolve(callback()).then(() => { throw error; }));
  }

  static resolve(value) {
    return value instanceof LearningPromise ? value : new LearningPromise(resolve => resolve(value));
  }

  static reject(error) { return new LearningPromise((resolve, reject) => reject(error)); }

  static all(iterable) {
    return new LearningPromise((resolve, reject) => {
      const values = Array.from(iterable);
      if (!values.length) { resolve([]); return; }
      const results = new Array(values.length);
      let remaining = values.length;
      values.forEach((value, index) => LearningPromise.resolve(value).then(result => {
        results[index] = result;
        remaining -= 1;
        if (!remaining) resolve(results);
      }, reject));
    });
  }
}
