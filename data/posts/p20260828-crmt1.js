/* 自动生成，请勿手改 */
window.__POST__ = {
  "id": "p20260828-crmt1",
  "title": "Clash Remote：从懒得开后台，到一个专用按钮",
  "summary": "家里两台路由器，每天切节点、换订阅、开关 TUN。我用 vibe coding 做了个 macOS 小软件，把 OpenClash 和猫猫收进同一个遥控里。",
  "content": "<p>家里两台会用到clash插件的设备。</p>\n<p>一台是 OpenWrt 主路由，装着 OpenClash。另一台是中兴随身 WiFi，UFI-TOOLS 上跑着「猫猫」。</p>\n<p>平时想干的事其实很无聊：换订阅、切节点、切规则/全局/直连、开一下 TUN。每一件都要打开网页，等 LuCI 转圈，或者打开 2333 端口那个插件面板，点进去再点进去。</p>\n<p>出门前把随身 WiFi 从规则切到直连，回到家又要切回去。订阅到期了，两台设备各贴一次链接。节点卡了，还得打开 Clash 面板找那一长串名字。</p>\n<p>我不是网管。我只是不想为这点事开三个网页。</p>\n<div class=\"callout\"><span class=\"callout-emoji\">📌</span><div class=\"callout-body\">面向的场景很具体：局域网里有一两台 Clash 设备，需要一个本机 App，点一下就能改订阅、节点和模式。不是再做一个 Yacd，也不是再做一个路由器后台。</div></div>\n<h2>痛点不是「不会配」，是「配过之后还要天天点」</h2>\n<p>OpenClash 的 LuCI 很全。猫猫的插件也很全。全的代价是：你每次只想按一个开关，却要穿过一整座后台。</p>\n<ul>\n<li>主路由在 192.168.10.x，随身 WiFi 在 192.168.0.x，浏览器收藏夹要记两套地址</li>\n<li>OpenClash 用 UCI / LuCI，猫猫用 Clash API 加 UFI 签名，接口完全不是一路货</li>\n<li>本机如果开着 FlClash 之类的系统代理，访问路由器局域网地址会被拐走，curl 都超时</li>\n<li>GLOBAL 里常常只看到一个「其它地区」，香港新加坡全埋在测速组里</li>\n</ul>\n<p>所以我想要的东西很窄：一个 macOS 小软件，记住登录过的设备，点下去就能改 Clash 相关设置。别的都不要。</p>\n<h2>Vibe coding：先连上，再谈界面</h2>\n<p>我没有先画原型。我让 Grok 对着第一台路由动手：地址、密码、插件名丢过去，让它自己探 OpenClash 到底暴露了哪些接口。</p>\n<p>这一步很 vibecoding。你不写设计文档，你把真实设备交给模型，让它用 ubus 登录、拉 status、拉订阅、打 Clash 面板。</p>\n<p>探完才发现，日常要的那几下，其实就几类动作：</p>\n<ol>\n<li>规则 / 全局 / 直连：打 Clash 的 <code>PATCH /configs</code>，马上生效</li>\n<li>TUN / 增强 / Mix：改 OpenClash 的运行模式，会重启核心</li>\n<li>订阅：写 UCI 的 <code>config_subscribe</code>，再触发更新</li>\n<li>节点：Clash API 的 <code>PUT /proxies/组名</code></li>\n</ol>\n<p>界面用 SwiftUI 原生做。Rust 也能写，但 macOS 上要轻、要好看，还是系统控件省事。工程就叫 Clash Remote，后来名字也定成这个——MonitorForClash 语法能过，但这个 App 是遥控，不是监视。</p>\n<h2>第一台：把 OpenClash 收成几个大按钮</h2>\n<p>左边设备列表，右边四个分区：控制、订阅、节点、规则。</p>\n<p>控制页就是你每天会按的：规则/全局/直连，流量接管，绕过大陆，嗅探。注释后来全删了。真用的人看见「直连」就知道是什么，不需要再写一行 china_ip_route。</p>\n<p>设备会记住。下次打开，点那台路由就能操。</p>\n<p>然后翻车了：本机系统代理把发往 192.168.10.1 的请求吃掉，应用一直超时。URLSession 关代理也不干净。最后改成 Network.framework 直连 TCP 发 HTTP，局域网才通。</p>\n<blockquote><p>Vibe coding 不是「生成一段能编译的代码」就结束。它会在你真实网络里摔跤。摔完再让模型对着报错改，这才叫从零到能用。</p></blockquote>\n<h2>节点页：不要下拉菜单</h2>\n<p>第一版节点是 Picker 加一排胶囊。能用，但完全不像在选节点。对照 Clash 面板那种卡片墙，改成了：</p>\n<ul>\n<li>顶部分组：GLOBAL、香港、新加坡、日本节点……</li>\n<li>下面卡片网格，当前节点有描边</li>\n<li>延迟绿/橙/红，右上角可以整组测速</li>\n</ul>\n<p>还有一件事：GLOBAL 里不能只显示一个「其它地区」。香港和新加坡的节点要从测速组里拆出来，铺在 GLOBAL 上。点某张香港卡片，就切到那条线。</p>\n<p>选择组和测速组不是界面硬分的。Clash 配置里本来就是 Selector 和 URLTest。前者能锁定，后者按延迟自动切。应用只是把这个事实摊开，再把埋着的地区节点拎到你眼前。</p>\n<h2>第二台：随身 WiFi 上的猫猫</h2>\n<p>第二台不是 OpenWrt。它是 UFI-TOOLS，端口 2333，插件叫猫猫，内核面板在 7788。</p>\n<p>运行时的模式、节点、TUN，走 Clash API 就够。订阅不行。猫猫把订阅写在 <code>/data/clash/Proxy/config.yaml</code> 的 <code>proxy-providers</code> 里，改完还要 <code>Clash.Service</code> 重启。</p>\n<p>写文件必须过 UFI 的登录签名。按文档用 HMAC-MD5 再套 SHA256，一直 401。后来对着前端混淆代码把签名拆开：不是对十六进制字符串做哈希，是对二进制半段做哈希。签对了，<code>whoami</code> 返回 root，订阅的增删才能在 App 里完成。</p>\n<p>现在选 ZTE U30Pro，订阅页能列出机场 01、02、03，添加、编辑、删除、更新都走同一份 yaml。</p>\n<h2><span style=\"font-size: 1.4375rem; letter-spacing: -0.02em; text-wrap-mode: initial;\">现在它能干什么</span></h2>\n<ul>\n<li>记住多台设备，点一下切换</li>\n<li>主路由 OpenClash：模式、TUN、订阅、节点、规则直连域名</li>\n<li>随身 WiFi 猫猫：模式、节点、TUN，以及 yaml 里的订阅增删</li>\n<li>本机开着系统代理也不影响访问局域网路由</li>\n</ul>\n<p>它仍然很窄。不管 WiFi 密码，不管短信，不管 Magisk。只操 Clash。</p>\n<p>这就是我要的 vibe coding：从一个很烦的日常动作出发，对着真实设备把接口摸清，摔过代理、签名和节点结构，最后收成一个可以放进应用程序文件夹的东西。</p>\n<p>从打开 LuCI 到打开 Clash Remote，中间差的不是功能列表，是你愿不愿意为「每天按三次」做一个专用按钮。</p>",
  "cover": "uploads/cover-clash-remote.png",
  "tags": [
    "技术",
    "工具"
  ],
  "date": "2026-08-28",
  "updated": "2026-08-28",
  "readingTime": 4,
  "rtManual": false,
  "words": 1437,
  "pinned": false,
  "status": "published",
  "hidden": false,
  "externalUrl": "",
  "wordGoal": 0
};
