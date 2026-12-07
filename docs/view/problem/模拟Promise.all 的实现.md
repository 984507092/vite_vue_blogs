---
date: 2024-05-06
---

# 模拟Promise.all 的实现

<MechanismDiagram id="promise-all-indexed-aggregation" title="Promise.all：计数与输入索引分别保存" />

**读图：** 左列枚举输入并为每项保存稳定索引，采用每项结果后登记成功与失败处理器。右列中不同项可按任意顺序完成，成功时写回原索引位置并递减剩余计数，全部成功后交付数组；首次拒绝则让聚合结果拒绝，但不会自动取消其他任务。实现还必须正确处理空输入、迭代抛错与 thenable 重复通知，不能只在最后一个索引回调里返回结果。

```javascript
function isPromise(x) {
    if ((typeof x == 'object' && x !== null) || typeof x == 'function') {
        if (typeof x.then == 'function') {
            return true;
        }
    }
    return false;
}

let obj = {
    axios: function (params) {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                resolve(params);
            }, 300);
        });
    },

    all: function (newArr) {
        return new Promise((resolve, reject) => {
            let results = [];
            let completed = 0;

            newArr.forEach((item, index) => {
                if (isPromise(item)) {
                    item.then(res => {
                        results[index] = res;
                        completed++;

                        if (completed === newArr.length) {
                            resolve(results);
                        }
                    }).catch(err => {
                        reject(err);
                    });
                } else {
                    results[index] = item;
                    completed++;

                    if (completed === newArr.length) {
                        resolve(results);
                    }
                }
            });
        });
    },
};

let b = [1, obj.axios(2), 3]; // 数组中包含了一个普通值和两个 Promise
obj.all(b).then(res => {
    console.log(res); // 输出所有请求的结果数组
}).catch(err => {
    console.error(err); // 处理错误
});

```
