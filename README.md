# 别想了你合不出飞升奶蛙

十四级魔性抽象奶蛙物理掉落合成小游戏——纯前端零依赖、零构建、零外部 CDN，直接推送到 GitHub 即可通过 **GitHub Pages** 在线游玩。

- **在线试玩**：https://yyke11.github.io/hechengdanaiwa/

<p align="center">
  <img src="./assets/preview.png" alt="别想了你合不出飞升奶蛙封面" width="320" />
</p>

## 游戏特色

- **十四级魔性奶蛙家族**：`奶蛋 → 小奶蛙 → 奶鼠 → 奶鸡 → 奶鱼 → 奶狗 → 奶猴 → 奶马 → 奶兔 → 抱胸奶蛙 → 嘉豪奶蛙 → 天使奶蛙 → 狂笑大蛙 → 飞升神蛙`
- **双神飞升彩蛋**：两只 Lv.14「飞升神蛙」相撞会触发双层金光环、24 颗金粒爆散、强震屏并弹出「飞升突破 **+5000**」，同时清出大片空间
- **物理手感优化**：6 子步碰撞解算、落稳自动停止持续旋转、2x–3x 高分屏 Retina 渲染、前 5 级优先分批加载 + 失败重试
- **声音体验**：内置无缝循环背景音乐 + Web Audio API 合成音效（投放气泡音、升调合成音、飞升突破和弦、晃动音效），一键静音并记忆偏好
- **全端操作**：
  - 手机端：触摸左右拖动瞄准、松手掉落（防误滚动）
  - 电脑端：鼠标移动瞄准点击掉落；也支持 `A/D` 或 `←/→` 移动、`空格/Enter` 掉落、`S` 晃动、`R` 重开

## 本地预览

直接双击 `index.html` 即可在浏览器运行，或用任意静态服务器打开：

```bash
python -m http.server 8080
# 打开 http://localhost:8080
```

## 部署到 GitHub Pages

1. 推送代码到 `https://github.com/yyke11/hechengdanaiwa`。
2. 打开仓库 **Settings → Pages → Build and deployment**：
   - **Source** 选 `Deploy from a branch`
   - **Branch** 选 `main`，目录选 `/ (root)`，点击 **Save**
   - 等待约 1 分钟即可访问在线地址：https://yyke11.github.io/hechengdanaiwa/

## 目录结构

```text
.
├── index.html          # 页面入口
├── style.css           # 响应式暖奶油界面样式
├── .nojekyll           # 禁用 Jekyll 加速静态资源托管
├── js/
│   ├── data.js         # 14 级角色配置与贴合轮廓的多圆碰撞体
│   ├── physics.js      # 复合多圆物理碰撞、合成与飞升突破渲染引擎
│   ├── audio.js        # 循环 BGM + Web Audio 音效
│   └── app.js          # 输入交互、3×5 图鉴、存档与动画循环
└── assets/
    ├── sprites/        # 14 张高清透明底魔性奶蛙 WebP
    ├── audio/bgm.mp3   # 无缝循环背景音乐
    ├── icon.png        # 抱胸奶蛙站点图标
    └── preview.png     # 封面预览图
```
