# BayRoute 湾行

面向青少年的 AI 大湾区城市探索 H5 原型。用户输入游玩时间、兴趣偏好、天气、出发地点和出行风格后，系统生成个性化路线与可分享路线卡片。

## 运行

```bash
npm start
```

默认地址：

```text
http://localhost:5177
```

## DeepSeek API

不要把真实 API key 写入前端文件。需要调用 DeepSeek 时，在启动服务前设置环境变量：

```bash
export DEEPSEEK_API_KEY="你的 key"
npm start
```

未设置 `DEEPSEEK_API_KEY` 时，应用会使用内置示例路线，方便面试演示和离线展示。
