// 在自己电脑上预览排行榜图片（不需要 Discord、不需要数据库）
// 用法：npm install 之后运行  node tests/render-sample.js   会在当前文件夹生成 rank-sample.png
const fs = require('fs');
const { renderRankImage } = require('../src/rankImage');

const entries = [
  { name: '阿星厨师长', tickets: 15 },
  { name: 'Xingcheng', tickets: 14 },
  { name: '小美Mei', tickets: 13 },
  { name: 'Assumie', tickets: 12 },
  { name: '超级长的名字用来测试省略号', tickets: 11 },
  { name: 'Kevin_Lim', tickets: 10 },
  { name: '陈大厨🍳', tickets: 10 },
  { name: '小笼包大师', tickets: 9 },
  { name: 'Sora_09', tickets: 9 },
  { name: '奶茶续命', tickets: 8 },
  { name: 'MomoChan', tickets: 8 },
  { name: '夜宵干饭王', tickets: 7 },
  { name: 'JasonTan', tickets: 7 },
  { name: '糖醋排骨', tickets: 6 },
  { name: 'KopiO', tickets: 6 },
  { name: '冰美式', tickets: 5 },
  { name: 'Luffy_MY', tickets: 5 },
  { name: '后厨实习生', tickets: 4 },
  // 故意只放 18 个人，测试 #19 和 #20「虚位以待」效果
];

renderRankImage(entries).then((buf) => {
  fs.writeFileSync('rank-sample.png', buf);
  console.log('✅ 已生成 rank-sample.png');
});
