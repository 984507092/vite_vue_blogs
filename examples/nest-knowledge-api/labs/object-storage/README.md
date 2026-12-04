# 对象存储签名URL实验

```sh
npm ci
npm test
```

默认离线：SDK本地计算签名并检查对象路径和60秒过期，不连接网络，不能据此宣称实际上传通过。占位凭证是明确fixture，不是真实密钥，完整签名URL作为临时Bearer秘密不打印。

真实上传需服务器环境显式配置 STORAGE_ONLINE=true、STORAGE_ENDPOINT、STORAGE_REGION、STORAGE_BUCKET、STORAGE_ACCESS_KEY、STORAGE_SECRET_KEY，再node lab.mjs。此操作会写入受权桶的固定教学对象tenants/team-a/uploads/lesson.txt，可能覆盖同名对象；请仅在自己的隔离测试桶使用。服务端密钥不发送浏览器，浏览器得到的短期URL仍只能在受控权限和大小策略下使用。
