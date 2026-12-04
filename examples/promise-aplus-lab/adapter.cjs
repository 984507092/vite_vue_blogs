const { CoursePromise } = require('./src/promise.cjs');

module.exports = {
  resolved: value => CoursePromise.resolve(value),
  rejected: reason => CoursePromise.reject(reason),
  deferred() {
    let resolve;
    let reject;
    const promise = new CoursePromise((fulfill, fail) => { resolve = fulfill; reject = fail; });
    return { promise, resolve, reject };
  },
};
