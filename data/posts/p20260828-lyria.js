/* 自动生成，请勿手改 */
window.__POST__ = {
  "id": "p20260828-lyria",
  "title": "Lyriam：从听歌看不见词，到屏幕顶上的灵动岛",
  "summary": "电脑开着 Apple Music，词在一个我不想打开的窗口里。我用 vibe coding 做了个贴在刘海上的歌词岛。",
  "content": "<p>电脑开着 Apple Music。</p>\n<p>歌在放。词不在屏幕上。</p>\n<p>Spotify 那边有 Lyricify。Apple Music 这边，B 站能搜到几个个人做的，要付钱。</p>\n<p>我每天听歌写东西，目光就在屏幕顶上一扫。不想为看一句词切到 Music 窗口，更不想再开一个播放器。</p>\n<p>那我为什么不自己做。</p>\n<div class=\"callout\"><span class=\"callout-emoji\">📌</span><div class=\"callout-body\">面向的场景很具体：Mac 上听 Apple Music，屏幕顶上要有同步歌词。收起是一条跑马灯，点开是带词的播放卡片。不是再做一个 Music，也不是做一个什么歌都能播的歌词软件。</div></div>\n<h2>痛点不是「没有歌词」，是「词在一个我不想打开的地方」</h2>\n<p>Apple Music 自己有逐字歌词。那是 Music.app 里的私有界面。</p>\n<p>第三方拿不到。</p>\n<p>AppleScript 去问 <code>lyrics of current track</code>，流媒体曲目经常是空的。那是内嵌歌词，不是正在唱的那一行。</p>\n<p>macOS 15.4 之后，私有的 MediaRemote 对非苹果签名的进程直接封死。想偷系统正在播什么，得到的是空数据。</p>\n<p>所以我想要的东西很窄：一个贴在刘海上的浮窗。Music 在播，它就出词。别的都不要。</p>\n<h2>Vibe coding：先对着 Music.app 探，再谈灵动岛</h2>\n<p>我没有先画原型。</p>\n<p>工程后来叫 Lyriam。名字是从 Lyricify 来的。它给 Spotify。这个给 Apple Music。</p>\n<p>界面用 SwiftUI。浮窗是 <code>NSPanel</code>，钉在主屏最上沿，跟着摄像头缺口居中。</p>\n<p>播放信息走 Apple Events，一秒问一次 Music.app：歌名、歌手、专辑、进度、是否在播。封面贵，只在切歌时再取。</p>\n<p>词不走苹果。走网易云公开的搜索和 LRC 接口，本地再按进度对行。同步引擎 0.2 秒看一次现在唱到哪句。</p>\n<p>日常要的那几下，其实就这几类动作：</p>\n<ol>\n<li>收起：封面、波形、当前一句歌词在岛上滚</li>\n<li>点一下或上滑：展开封面、歌名、进度、控制、同步歌词</li>\n<li>横滑：上一首 / 下一首</li>\n<li>⌘,：设置</li>\n</ol>\n<h2>第一版能看：顶上那一条开始出词</h2>\n<p>收起态默认出歌词。这是 Lyriam 自己的东西，后来怎么改外形都不能动。</p>\n<p>展开也出同步歌词。封面色渗一点进黑底。右侧四根波形。菜单栏图标可以藏。</p>\n<p>第一次启动，系统会问能不能控制 Music。不给权限，岛就是空的。</p>\n<p>然后翻车了。</p>\n<p>网易云不带浏览器头，热门歌直接空。加上 User-Agent、Referer、Origin 才有 LRC。</p>\n<p>有的正版曲目，官方结果仍然没词。同一首歌的现场或翻唱版本却有。后来改成先搜一串候选，歌手对上的优先，依次去要，要到非空的 LRC 才停。</p>\n<blockquote><p>Apple 不把逐字歌词给你。你就去别的地方要。要不到官方那条，就换一条还能对上的。</p></blockquote>\n<h2>外形想做成岛，摔回自己的歌词</h2>\n<p>能看词之后，外形开始手痒。</p>\n<p>我想让它更像顶栏灵动岛：圆角、贴顶、点开变卡片。调过宽度，调过肩线，调过 <code>clipShape</code>。</p>\n<p>摔了。</p>\n<p>收起态被加宽，歌词多出一截，看起来像一张小卡片，不像岛。展开之后右上角冒出一条白弧，像假阴影，顶边还没贴死屏幕。</p>\n<p>局部修 path 修不回来。后来把本机的 Lyriam.app 全删了，从备份的安装包重新装回去。</p>\n<p>外形可以再磨。歌词行为不行。</p>\n<ul>\n<li>收起默认出词，没有词才退回歌名</li>\n<li>展开同样出同步歌词</li>\n<li>岛要贴着刘海，不要自己长成一条广告</li>\n</ul>\n<p>设置里这两个开关默认就是开的。不是可有可无的装饰。</p>\n<h2>现在它能干什么</h2>\n<ul>\n<li>Apple Music 在播，顶上就有当前一句</li>\n<li>点开看封面、进度、控制和整页歌词</li>\n<li>横滑切歌，上滑展开，离开就收</li>\n<li>字体、字号、跑马灯速度、跟封面色还是自定义色，可以调</li>\n<li>全屏游戏时可以藏。没有刘海的屏幕可以假装有一个缺口</li>\n</ul>\n<p>它仍然很窄。不管 Spotify，不管网易云客户端，不管你自己往 Music 里贴的纯文本歌词。</p>\n<p>源码在 GitHub 上，叫 Lyriam。本机编译就是目录里那条 <code>./build.sh</code>。</p>\n<p>从切开 Music 窗口，到抬头看屏幕顶上那一行，中间差的不是播放器，是你愿不愿意为「正在唱的那句」做一个专用浮窗。</p>",
  "cover": "uploads/cover-lyriam.png",
  "tags": [
    "技术",
    "工具"
  ],
  "date": "2026-06-24",
  "updated": "2026-06-24",
  "readingTime": 3,
  "rtManual": false,
  "words": 1117,
  "pinned": false,
  "status": "published",
  "hidden": false,
  "externalUrl": "",
  "wordGoal": 0
};
