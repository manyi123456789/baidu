# 微光社区：GitHub Pages + Firebase

这是一个免费的静态托管社区：邮箱注册/登录、公开动态、群聊、双方私聊、举报、管理员审核公开内容和封禁账号。

权限设计：
- 群聊：登录成员可见；管理员可以管理群聊消息。
- 私聊：只有发送者和收件人可见；普通管理员账号不读取、不查询私聊集合。
- 管理员：只管理动态、群聊、举报和账号。

重要边界：Firebase 项目所有者、拥有 Firebase 控制台/服务账号权限的人可以绕过客户端规则访问项目数据，所以“管理员看不到私聊”只对按规则创建的普通管理员账号成立。不要把 Firebase 项目所有者账号交给日常管理员。

## 部署

1. 在 Firebase Console 新建项目，启用 Authentication > Sign-in method > Email/Password。
2. 创建 Firestore Database，把 `firestore.rules` 发布到 Rules。
3. 在项目设置注册 Web App，复制配置，填入 `app.js` 顶部的 `firebaseConfig`。
4. 把 `chat-community` 目录放入 GitHub 仓库，GitHub Settings > Pages > Deploy from branch，选择 `main` / `/root`。
5. 页面地址会是 `https://你的用户名.github.io/仓库名/`。
6. 先注册账号，再在 Firestore 的 `users/<UID>` 文档把 `admin` 改成 `true`。不要把 service-account JSON 或私钥放入仓库。

## 私聊使用

账号中心会显示你的 Firebase UID。把该 ID 通过安全方式提供给对方，对方在私聊输入框填写该 UID。UID 不等于密码，但建议不要公开粘贴在动态或群聊里。

## 管理员账号

我不能替你创建或保管管理员密码，也不能在没有你的 GitHub/Firebase 授权时替你发布。建议用专门邮箱和唯一密码，并单独保管 Firebase 项目所有者账号。

## 本地预览

在本目录运行 `python3 -m http.server 8080`，打开 `http://localhost:8080`。填入 Firebase 配置后才能实际注册和登录。
