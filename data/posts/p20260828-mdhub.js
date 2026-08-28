/* 自动生成，请勿手改 */
window.__POST__ = {
  "id": "p20260828-mdhub",
  "title": "ModelHub：从三个网页来回切，到手机上三个按钮",
  "summary": "课设要交 Android 作业。我把 OpenRouter、Ollama 和 Windows 上的 ComfyUI 收进同一个聊天界面。它能跑通，但只是实训，不是给大规模用的产品。",
  "content": "<p>课设要交一个能跑起来的 Android 作业。</p>\n<p>手上刚好有三样东西：手机、Mac 上的 Ollama、同一局域网里 Windows 开着的 ComfyUI。</p>\n<p>平时问模型，要打开 OpenRouter 网页。问本地模型，要打开 Ollama 那一页。生图，再切到 ComfyUI 的浏览器。</p>\n<p>三个地址，三套界面。交作业那天，演示还得来回切。</p>\n<p>我不想为这点事在答辩的时候开三个标签页。</p>\n<div class=\"callout\"><span class=\"callout-emoji\">📌</span><div class=\"callout-body\">这是一门课的实训作业。面向的场景很具体：自己的手机，连自己的 Key 和自己局域网里的服务，三个按钮切云端对话、本地对话、Windows 生图。不是成熟产品，也不是给大规模实际应用准备的 App。没有账号体系，没有排队，没有多租户。</div></div>\n<h2>痛点不是「不会调 API」，是「交作业还要切三个网页」</h2>\n<p>OpenRouter 很全。Ollama 也很全。ComfyUI 更全。</p>\n<p>全的代价是：你每次只想发一句话，却要记住三个后台。</p>\n<ul>\n<li>云端要贴 Key，再从一长串模型里挑一个</li>\n<li>本地要填局域网地址，模拟器还得写成 <code>10.0.2.2</code></li>\n<li>生图要 ComfyUI 听在局域网，而不是只听 <code>127.0.0.1</code></li>\n</ul>\n<p>所以我想要的东西很窄：一个原生 Android 小软件，底下三个模式，聊天气泡里把话和图收回来。交得出作业就行。别的都不要。</p>\n<h2>Vibe coding：先对着真实服务探，再谈工作台</h2>\n<p>我没有先画原型。</p>\n<p>工程叫 ModelHub。Kotlin 原生 View，聊天界面是代码搭的。网络走 OkHttp。</p>\n<p>探完才发现，日常要的那几下，其实就三类动作：</p>\n<ol>\n<li>云端：填 OpenRouter Key，点「获取模型」，对流式接口说话</li>\n<li>本地：填 Ollama 地址，点「刷新模型」，打 <code>/api/chat</code></li>\n<li>生图：填 ComfyUI 地址和 checkpoint 文件名，<code>POST /prompt</code>，再轮询 <code>/history</code>，最后 <code>/view</code> 把图拉回来</li>\n</ol>\n<p>三种模式各自一份聊天记录，存在本机 <code>SharedPreferences</code> 里。Key 和地址也只存在手机上。仓库里不放密钥，不放内网 IP。</p>\n<h2>第一版能发：底下三个按钮</h2>\n<p>云端、本地、生图。点哪个，输入框提示就换成哪件事。</p>\n<p>云端那路会把字一个个刷出来。本地那路等整段回来。生图那路按钮写成「生成」，底下写着可能要几十秒到几分钟。</p>\n<p>设置、深色、清空，三个小按钮就够用。演示的时候不用再解释一排菜单。</p>\n<p>然后翻车了。</p>\n<p>校园网或某些 DNS 解析不了 <code>openrouter.ai</code>，请求直接 UnknownHost。后来给 OkHttp 加了一串 DNS-over-HTTPS 回退：先系统，再 DNSPod、阿里、Cloudflare。</p>\n<p>Windows 上的 ComfyUI 默认只给本机开。手机打过去是空的。要它听局域网，防火墙放行 8188，Android 还得允许明文 HTTP。通了之后，图还没出来，60 秒超时先把请求掐死。轮询后来放到大约十分钟，读超时跟着放宽。</p>\n<p>旧的 checkpoint 名字还留在手机里，跟 Windows 上实际的 Z-Image 对不上。得自己在设置里改成那份 <code>.safetensors</code> 文件名。</p>\n<blockquote><p>课设能交差，靠的不是架构图。是你真机连上自己电脑，字能出来，图能回来。</p></blockquote>\n<h2>产品决定：三个模式不要揉成一个输入框</h2>\n<p>云端、本地、生图不是三种皮肤。</p>\n<p>一个要 Key，一个要局域网地址，一个要模型文件名。揉成同一个「发送」，演示的时候一定忘切。</p>\n<p>所以底下就是三个按钮。历史也分开。切走再切回来，上次说的话还在。</p>\n<p>它仍然把很多事做得很短：云端请求只带最近几轮，字数也裁过。这不是优化，是作业体量。撑不住真正的长对话，也撑不住很多人同时用。</p>\n<h2>现在它能干什么</h2>\n<ul>\n<li>手机上切云端，对着 OpenRouter 流式聊天</li>\n<li>切本地，连局域网里的 Ollama</li>\n<li>切生图，把提示词交给 Windows 上的 ComfyUI，图显示在气泡里</li>\n<li>深色模式，记录留在本机</li>\n</ul>\n<p>它仍然很窄。这是课程实训作业，能在自己的设备和自己的服务上跑通。不是成熟 App，更不是面向实际大规模应用的东西。</p>\n<p>不管注册登录，不管计费，不管把别人的 GPU 租出去。源码在 GitHub 上，叫 ModelHub。</p>\n<p>从打开三个网页，到打开手机按一下发送，中间差的不是平台，是这门课要你把接口真正接到自己手上。</p>",
  "cover": "uploads/cover-modelhub.png",
  "tags": [
    "技术",
    "教程"
  ],
  "date": "2026-06-23",
  "updated": "2026-06-23",
  "readingTime": 3,
  "rtManual": false,
  "words": 1056,
  "pinned": false,
  "status": "published",
  "hidden": false,
  "externalUrl": "",
  "wordGoal": 0
};
