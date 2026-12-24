// Display order and primary assignments for HTTPArchive/wappalyzer technologies.
// Single-category products inherit their source ID unless explicitly listed.
// Multi-category products always have a named assignment, independent of ID order.
export const domainGlyphs = {
  frontend: 'M9 7 4 12l5 5m6-10 5 5-5 5',
  appdev: 'M4 6h16v12H4zM8 10l3 2-3 2m5 0h3',
  content: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h6m-6 4h4',
  infra: 'M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01',
  analytics: 'M4 20h16M7 16v-5m5 5V6m5 10v-3',
  security: 'M12 3 4 6v5.5c0 4.8 3.3 8.2 8 9.5 4.7-1.3 8-4.7 8-9.5V6zM9 12l2 2 4-4',
  features: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  marketing: 'M4 17l6-6 4 4 6-7m-5 0h5v5',
  business: 'M4 5h16v11H9l-5 4zM8 10h8m-8 3h5',
  ecommerce: 'M5 8h14l1 12H4zM9 8V6a3 3 0 0 1 6 0v2',
}

export const primaryGroups = [
  {
    domain: 'frontend',
    key: '前端开发',
    categories: [
      [12, '前端框架', [
        "Blazor", "Frontity", "Htmx", "Livewire", "Magewire", "Marko", "Preact", "Qwik", "Stencil",
        "lit-element",
      ]],
      [112, '全栈框架', [
        "Blitz.js", "Catberry.js", "Fresh", "Hydrogen", "Leptos", "Meteor", "Next.js", "Nuxt.js",
        "RedwoodJS", "Remix", "Sapper", "SolidStart", "SvelteKit",
      ]],
      [113, '路由与导航', [
        "Barba.js", "History", "React Router", "Swup", "Turbo", "Turbolinks", "Ziggy",
      ]],
      [114, '状态管理', [
        "Immutable.js", "JsObservable", "MobX", "React Redux", "Redux", "Vuex",
      ]],
      [115, '数据请求与同步', [
        "Apollo", "Axios", "Xajax",
      ]],
      [66, 'UI 组件库', [
        "AlertifyJS", "AlloyUI", "Choices", "DHTMLX", "Dojo", "Essential JS 2", "ExtJS", "OpenUI5",
        "Popper", "React Aria", "Select2", "Selectize", "SweetAlert", "SweetAlert2", "Tippy.js",
        "Webix", "jComponent", "jQuery Modal", "jQuery UI", "metisMenu", "toastr",
      ]],
      [116, 'CSS 框架', [
        "Automatic.css", "Bootstrap", "Bulma", "Flat UI", "Material Design Lite", "Materialize CSS",
        "Milligram", "Pico CSS", "Pure CSS", "Semantic UI", "Shapecss", "Tachyons", "Tailwind CSS",
        "UIKit", "UnoCSS", "W3.CSS", "ZURB Foundation", "siimple",
      ]],
      [117, '样式工具', [
        "BEM", "Emotion", "JSS", "Less", "Panda CSS", "Prefix-Free", "Sass", "Stitches",
        "styled-components",
      ]],
      [17, '字体服务', [
        "Custom Fonts",
      ]],
      [118, '图标库', [
        "Bootstrap Icons", "Font Awesome", "Fork Awesome", "Glyphicons", "Ionicons", "Lucide",
        "Twitter Emoji (Twemoji)",
      ]],
      [119, '构建工具', [
        "Turbopack", "Vite", "Webpack", "parcel",
      ]],
      [120, '编译工具', [
        "Babel", "KPHP", "SWC",
      ]],
      [121, '模板引擎', [
        "Handlebars", "Hogan.js", "JsRender", "JsViews", "Mustache", "lit-html",
      ]],
      [122, '模块加载与微前端', [
        "Loadable-Components", "Module Federation", "RequireJS", "qiankun",
      ]],
      [59, 'JavaScript 库', [
        "Browser-Update.org", "Intersection Observer", "MooTools", "Prototype", "RxJS", "Zone.js",
      ]],
      [123, '动画与滚动', [
        "AOS", "Animate.css", "GSAP", "Granim.js", "Lenis", "LottieFiles", "Rive", "ScrollMagic",
        "Vue2-animate", "anime.js", "particles.js", "scrollreveal", "shine.js",
      ]],
      [25, '数据可视化', [
        "Kibana",
      ]],
      [124, '图形与三维渲染', [
        "A-Frame", "Babylon.js", "KineticJS", "PIXIjs", "Raphael", "Snap.svg", "Three.js",
      ]],
      [125, '游戏引擎', [
        "Cocos2d", "Phaser",
      ]],
      [26, '移动端框架', [
        "Enyo", "Flutter", "Ionic", "Mobify", "Sencha Touch", "Wink",
      ]],
      [126, '轮播与图片浏览', [
        "FancyBox", "Flickity", "Fresco", "Glide.js", "Glider.js", "Keen-Slider", "Lightbox",
        "OWL Carousel", "PhotoSwipe", "Slick", "Slider Revolution", "Slimbox", "Slimbox 2",
        "Splide", "SpriteSpin", "Supersized", "Swiffy Slider", "Swiper", "Tiny Slider",
        "prettyPhoto",
      ]],
      [24, '富文本编辑器'],
      [127, '表格与数据网格', [
        "Bootstrap Table", "DataTables", "vxe-table",
      ]],
      [128, '日期与时间', [
        "Day.js", "Moment Timezone", "Moment.js",
      ]],
    ],
  },
  {
    domain: 'appdev',
    key: '应用开发',
    categories: [
      [18, 'Web 应用框架', [
        "Akka HTTP", "Banshee", "Blade", "Express", "Flask", "Kemal", "Koa", "Koala Framework",
        "Snap", "actionhero.js",
      ]],
      [27, '编程语言', [
        "Elm",
      ]],
      [129, '运行环境', [
        "Adobe Flash", "Mono", "Node.js", "PyScript", "WebAssembly",
      ]],
      [130, '接口与数据服务', [
        "Apigee",
      ]],
      [131, '后端即服务', [
        "Firebase", "Supabase",
      ]],
      [132, '实时通信', [
        "Laravel Echo", "Socket.io", "WebRTC",
      ]],
      [47, '开发工具', [
        "Storybook",
      ]],
      [133, '代码托管与版本控制', [
        "Atlassian Bitbucket", "Atlassian FishEye", "Gerrit", "GitLab", "Gitea", "Gitiles", "Gogs",
        "OpenGrok", "Phabricator", "cgit", "git", "gitweb",
      ]],
      [44, '持续集成', [
        "GitLab CI/CD",
      ]],
      [134, '测试与代码质量', [
        "Karma", "SonarQubes",
      ]],
      [135, '开发与调试环境', [
        "Clockwork", "CodeSandbox", "Microsoft Visual Studio", "PHPDebugBar", "Replit",
      ]],
      [20, '内容编辑器', [
        "Gutenberg", "Web Stories for WordPress",
      ]],
      [136, '文档与代码渲染', [
        "Google Code Prettify", "Highlight.js", "KaTeX", "Marked", "MathJax", "PDF.js", "Prism",
        "Pygments", "Strapdown.js", "SyntaxHighlighter",
      ]],
      [137, '低代码应用开发', [
        "Appian", "Base44", "Betty Blocks", "Bubble", "OutSystems",
      ]],
      [138, '文件处理与上传', [
        "Dropzone", "FilePond", "GoAnywhere", "Progress MOVEit",
      ]],
      [139, '数据格式与查询语言', [
        "AsciiDoc", "GraphQL", "XSLT",
      ]],
      [140, '无服务器计算', [
        "Cloudflare Workers", "Deno Deploy",
      ]],
    ],
  },
  {
    domain: 'content',
    key: '内容与建站',
    categories: [
      [1, '内容管理系统（CMS）', [
        "1C-Bitrix", "Arc XP", "Botble CMS", "Brownie", "Chameleon system", "ContentBox",
        "CrownPeak", "Dynamicweb", "Ghost", "Hinza Advanced CMS", "Jahia DX", "K2",
        "Melis Platform", "Mura CMS", "PencilBlue", "Pimcore", "RBS Change", "Roadiz CMS", "SOBI 2",
        "SobiPro", "WordPress", "eZ Publish",
      ]],
      [11, '博客', [
        "Halo", "Hatena Blog", "Posterous", "Serendipity", "Tistory",
      ]],
      [51, '网页构建器', [
        "Bold Page Builder", "BoldGrid", "Bricks", "Colibri WP", "Dealer Spike", "Divi", "Duda",
        "Elementor", "Essent SiteBuilder Pro", "Flazio", "GemPages", "GenerateBlocks",
        "GoDaddy CoBlocks", "GrapesJS", "Hypervisual Page Builder", "Instapage", "JouwWeb",
        "KlickPages", "Launchrock", "LayoutHub", "Live Story", "LiveCanvas", "Oxygen",
        "Pixieset Website", "SeedProd Coming Soon", "Semplice", "SiteOrigin Page Builder",
        "Siteglide", "SolidPixels", "Stackable", "Thrive Architect", "Unbounce", "Unicorn Platform",
        "WebNode", "WebSite X5", "WebZi", "Weblium", "Wix", "Zipify Pages", "wpBakery",
      ]],
      [159, 'AI 建站', [
        "Bolt.new", "Duda Vibe", "Durable", "Emergent", "Lovable", "Manus", "Vercel v0",
      ]],
      [57, '静态站点生成器', [
        "Astro", "Gatsby",
      ]],
      [4, '文档工具', [
        "Docusaurus", "Mintlify", "Nextra", "ReadMe", "Support Hero", "VitePress", "VuePress",
      ]],
      [8, '维基', [
        "TiddlyWiki", "Tiki Wiki CMS Groupware",
      ]],
      [2, '论坛与社区', [
        "Asgaros Forum", "Product Hunt", "phpwind",
      ]],
      [15, '评论系统'],
      [7, '图库与相册', [
        "Chevereto", "FooPlugins FooGallery", "Imagely NextGEN Gallery", "NextGEN Gallery",
        "Photo Gallery", "PhotoShelter", "Responsive Lightbox & Gallery",
      ]],
      [21, '学习管理系统（LMS）', [
        "LearnDash", "Podia", "Skolengo", "ThimPress LearnPress", "Thrive Apprentice",
      ]],
      [49, '信息订阅', [
        "RSS",
      ]],
      [50, '文档管理系统（DMS）', [
        "DocuSign", "EPrints",
      ]],
      [80, 'WordPress 主题'],
      [81, 'Shopify 主题'],
      [87, 'WordPress 插件', [
        "EventOn", "Super Socializer",
      ]],
      [100, 'Shopify 应用', [
        "Vitals",
      ]],
      [95, '数字资产管理', [
        "Acquia Content Hub",
      ]],
      [96, '内容策展', [
        "Covet.pics", "Letro", "Tagembed",
      ]],
      [5, '网页微件', [
        "AddShoppers", "Astra Widgets", "Avada Boost Sales", "CareCart Sales Pop Up", "Envybox",
        "Gravatar", "Justuno", "Libravatar", "Nextsale", "OptiMonk", "Picreel", "SWFObject",
        "Spin-a-Sale", "WP Live Visitor Counter",
      ]],
      [141, '内容出版', [
        "Issuu", "Reveal.js",
      ]],
    ],
  },
  {
    domain: 'infra',
    key: '基础设施',
    categories: [
      [22, 'Web 服务器', [
        "Nginx",
      ]],
      [64, '反向代理', [
        "EZproxy",
      ]],
      [65, '负载均衡'],
      [31, '内容分发网络（CDN）', [
        "Azure CDN", "Azure Edge Network", "Edgio", "QUIC.cloud",
      ]],
      [23, '缓存', [
        "W3 Total Cache", "WP Fastest Cache", "WP Rocket", "WordPress Super Cache", "wpCache",
      ]],
      [33, '服务器扩展'],
      [34, '数据库'],
      [3, '数据库管理工具'],
      [28, '操作系统'],
      [9, '主机面板', [
        "EasyEngine", "SlickStack", "Webmin",
      ]],
      [62, '应用托管平台', [
        "Netlify", "PlatformOS", "PythonAnywhere",
      ]],
      [63, '云基础设施', [
        "Hetzner", "Leaseweb", "OVHcloud", "Vultr",
      ]],
      [88, '网站托管', [
        "Aruba.it", "Flywheel", "GitHub Pages", "Kinsta", "Liquid Web", "Nexcess", "Pagely",
        "Seravo", "SiteGround", "Starhost", "Strato", "Tiiny Host", "WP Engine",
      ]],
      [60, '容器'],
      [48, '网络存储', [
        "Nextcloud", "h5ai", "ownCloud",
      ]],
      [37, '网络监控', [
        "Zabbix",
      ]],
      [45, '系统与资产管理'],
      [46, '远程访问', [
        "Acquire Cobrowse",
      ]],
      [109, '域名停放', [
        "ParkingCrew",
      ]],
      [142, '网络协议', [
        "HTTP/2", "HTTP/3", "SPDY",
      ]],
      [143, '对象存储', [
        "Alibaba Cloud Object Storage Service", "Amazon S3", "DigitalOcean Spaces",
        "Google Cloud Storage",
      ]],
      [144, '云服务平台', [
        "Amazon Web Services", "Azure", "Tencent Cloud", "Yandex.Cloud",
      ]],
    ],
  },
  {
    domain: 'analytics',
    key: '数据与运维',
    categories: [
      [10, '访问分析', [
        "Adobe Client Data Layer", "Albacross", "Branch", "Contentsquare", "Decibel", "Demandbase",
        "Dreamdata", "Etracker", "ExactMetrics", "GetSocial", "Invoca", "Jirafe", "Mapp", "Marfeel",
        "Metrilo", "MonsterInsights", "Panelbear", "Roistat", "Sirge", "Site Kit",
        "Snowplow Analytics", "WP-Statistics", "Webolytics",
      ]],
      [78, '性能监控', [
        "AppDynamics", "Atatus", "Azure Monitor", "Blue Triangle", "Boomerang",
        "Cloudflare Browser Insights", "Conviva", "Datadog", "Elastic APM", "Google Cloud Trace",
        "Instana", "OneAPM", "Oracle Dynamic Monitoring Service", "Quanta", "Request Metrics",
        "Splunkd", "Stackify", "web-vitals",
      ]],
      [92, '性能优化', [
        "AMP", "AiSpeed", "Autoptimize", "Booster Page Speed Optimizer", "Flying Pages",
        "FlyingPress", "Google PageSpeed", "HeadJS", "Hyperspeed", "Instant.Page", "InstantClick",
        "LazySizes", "LazySizes unveilhooks plugin", "Lozad.js", "NitroPack", "PerfectApps Swift",
        "Perfmatters", "Performance Lab", "Quicklink", "Render Better",
        "Sections.design Shopify App Optimization", "WP-Optimize", "Yottaa", "a3 Lazy Load",
      ]],
      [145, '错误监控', [
        "BugSnag", "Honeybadger", "Noibu", "Raygun", "Rollbar", "Sentry",
      ]],
      [146, '可用性与状态监控', [
        "Atlassian Statuspage", "Better Stack", "Cachet", "Checkly", "HetrixTools", "Hund.io",
        "Instatus", "Pingdom Uptime Monitoring", "RapidSpike", "Statping", "Status.io",
        "StatusCast", "Statuspal", "Staytus", "Upptime", "UptimeRobot", "Uptrends", "Vigil",
        "cState",
      ]],
      [13, '问题跟踪', [
        "Atlassian Jira Issue Collector",
      ]],
      [42, '标签管理器', [
        "Cloudflare Zaraz", "PixelYourSite", "Signal", "Trackify X",
      ]],
      [54, '搜索引擎优化（SEO）', [
        "Ahrefs", "Avada SEO", "RankMath SEO", "The SEO Framework", "Yoast SEO",
        "Yoast SEO for Shopify",
      ]],
      [74, 'A/B 测试', [
        "Adobe Target", "ConvertFlow", "Leaflet platform", "Neat A/B testing", "Optimizely",
        "Oracle Maxymiser", "VWO", "Zoho PageSense",
      ]],
      [85, '功能管理', [
        "Split", "Statsig",
      ]],
      [97, '客户数据平台', [
        "Permutive", "Salesforce Audience Studio", "Tealium",
      ]],
      [86, '用户分群'],
    ],
  },
  {
    domain: 'security',
    key: '安全与身份',
    categories: [
      [16, '网站安全', [
        "Admiral", "CoinHive Captcha", "CopyPoison", "Imperva", "Limit Login Attempts Reloaded",
        "SiteGuard WP Plugin", "Solve Media", "Sqreen", "Sucuri", "Tencent Waterproof Wall",
        "Wordfence", "eNamad", "iThemes Security",
      ]],
      [69, '身份验证', [
        "Microsoft Authentication", "Onfido", "SheerID", "VerifyPass", "Wordfence Login Security",
      ]],
      [67, 'Cookie 合规', [
        "Borlabs Cookie", "Complianz", "Cookie Information plugin", "Cookie Notice",
        "HulkApps GDPR/CCPA Compliance Manager", "Moove GDPR Consent", "Pandectes",
        "Q4 Cookie Monster", "Shopify Consent Management", "Sirdata", "Ultimate GDPR & CCPA",
      ]],
      [70, '证书服务'],
      [83, '浏览器指纹识别', [
        "ClientJS", "FingerprintJS",
      ]],
      [56, '浏览器挖矿'],
      [147, '反欺诈与风险控制', [
        "Kount", "Riskified", "Sift", "Signifyd", "ThreatMetrix", "TruValidate",
      ]],
    ],
  },
  {
    domain: 'features',
    key: '网站功能',
    categories: [
      [14, '视频播放器', [
        "Kaltura", "STN Video", "jPlayer", "lite-youtube-embed",
      ]],
      [38, '媒体服务器'],
      [103, '直播', [
        "Boutiq", "Livescale",
      ]],
      [35, '地图', [
        "Microsoft Azure Maps", "TurfJS", "Ushahidi",
      ]],
      [79, '地理定位', [
        "InstantGeo", "Loqate", "MaxMind", "Shopify Geolocation App",
      ]],
      [29, '站内搜索', [
        "Attraqt", "Bloomreach Discovery", "Boost Commerce", "Coveo", "Findify", "Loop54",
        "Luigi’s Box", "Nuqlium", "Unbxd", "Yext",
      ]],
      [58, '用户引导', [
        "Pendo", "Userpilot",
      ]],
      [68, '无障碍辅助', [
        "Monsido",
      ]],
      [89, '翻译', [
        "GTranslate", "GTranslate app", "LangShop", "Paraglide JS", "Polylang", "Transcy",
        "Transifex", "Translate WordPress", "WPML", "WooCommerce Multilingual",
      ]],
      [110, '表单构建器', [
        "Caldera Forms", "Contact Form 7", "Formidable Form", "Getsitecontrol",
        "Globo Form Builder", "Gravity Forms", "HulkApps Form Builder", "MailChimp for WordPress",
        "Marketo Forms", "Ninja Forms", "WPForms",
      ]],
      [105, '增强现实'],
      [148, '社交元数据', [
        "Open Graph",
      ]],
      [149, '渐进式 Web 应用', [
        "PWA",
      ]],
      [150, '音频服务', [
        "Howler.js", "ResponsiveVoice", "SoundManager", "Spotify Web API",
      ]],
      [151, '多媒体处理', [
        "Cloudflare Stream", "Cloudimage", "Cloudinary", "EWWW Image Optimizer", "Gumlet",
        "ImageEngine", "Imgix", "Pixc", "ShortPixel Image Optimizer", "TwicPics",
      ]],
      [19, '其他网站服务'],
    ],
  },
  {
    domain: 'marketing',
    key: '营销与增长',
    categories: [
      [32, '营销自动化', [
        "6sense", "Actito", "ActiveCampaign", "Airship", "Aument", "Autopilot", "Bluecore", "Braze",
        "Carts Guru", "CleverTap", "ClickFunnels", "Connectif", "Contlo", "Dotdigital", "Emarsys",
        "Firepush", "Genesys Cloud", "GetResponse", "Leanplum", "Listrak", "MoEngage",
        "Netcore Cloud", "Noddus", "Ometria", "Omnisend", "PayPal Marketing Solutions", "Privy",
        "SALESmanago", "SpotHopper", "WebEngage", "Wisepops", "e-goi", "eSputnik", "emBlue",
      ]],
      [36, '广告', [
        "AD EBiS", "DoubleVerify", "Ezoic", "LiveIntent", "Outbrain", "Yahoo Advertising",
      ]],
      [71, '联盟营销', [
        "Affiliate B", "Affilo", "LinkMink", "Optimise", "Pretty Links", "Refersion",
        "eBay Partner Network",
      ]],
      [75, '邮件服务', [
        "Aweber", "Bronto", "Campaign Monitor", "Constant Contact", "Creativ.eMail", "MailChimp",
        "MailerLite", "Mailmunch", "Sailthru", "SendPulse", "Sendinblue",
      ]],
      [76, '个性化推荐', [
        "Acquia Personalization", "Barilliance", "BrightInfo", "Cxense", "DataMilk",
        "Dynamic Yield", "Frosmo", "Karte", "Kibo Personalization", "Linx Impulse", "Monetate",
        "Nosto", "Obviyo", "Prediggo", "Rebuy", "SalesFire", "Salesforce Interaction Studio",
        "Syte", "The Hotels Network", "Trbo", "Triggerbee", "Visely", "Wair", "uMarketingSuite",
      ]],
      [77, '再营销', [
        "AdRoll", "Criteo",
      ]],
      [84, '忠诚度与奖励', [
        "BON Loyalty", "Growave", "Lootly", "Rise.ai", "SpurIT Loyalty App", "Worldz",
      ]],
      [94, '推荐营销', [
        "Extole", "Flocktory", "ReferralCandy", "SaaSquatch", "Talkable",
      ]],
      [98, '购物车挽回', [
        "BiteSpeed", "Jilt App", "Jilt plugin", "RecoverMyCart", "SpurIT Abandoned Cart Reminder",
      ]],
      [152, '推送通知', [
        "Izooto", "OneSignal", "PushOwl Web Push Notifications",
      ]],
      [153, '用户反馈', [
        "Canny", "Feedback Fish", "GetFeedback", "InMoment", "Medallia", "Mopinion", "Sleekplan",
        "Sprig", "UserReport", "UserVoice", "UserZoom",
      ]],
    ],
  },
  {
    domain: 'business',
    key: '客户与企业服务',
    categories: [
      [52, '在线聊天', [
        "Carrot quest", "Channel.io", "Chord", "GetButton", "Infoset", "Instabot", "Kakao",
        "LiveHelp", "ManyChat", "ManyContacts", "Podium", "PushDaddy Whatsapp Chat", "Qualified",
        "Shopify Chat", "Yandex.Messenger",
      ]],
      [53, '客户关系管理（CRM）', [
        "HighLevel", "HubSpot", "Koala", "NationBuilder", "Neon CRM", "Pipedrive", "RockRMS",
        "Salesfloor", "Service Provider Pro", "iHomefinder IDX", "vcita",
      ]],
      [30, '网页邮箱'],
      [55, '财务管理', [
        "Jibres",
      ]],
      [72, '预约安排', [
        "Bokun", "BookThatApp", "Bookingkit", "Bookly", "Booksy", "Checkfront", "CoconutSoftware",
        "FareHarbor", "Meeting Scheduler", "MindBody", "Peek", "Regiondo", "Reservio", "Rezdy",
        "Rezgo", "Setmore",
      ]],
      [73, '调查问卷', [
        "Octane AI",
      ]],
      [90, '用户评价', [
        "Ali Reviews", "Autoketing Product Reviews", "Birdeye", "Clutch", "FireApps Ali Reviews",
        "HulkApps Product Reviews", "Okendo", "Reputon", "Rich Plugins Reviews",
        "Shopify Product Reviews", "SocialJuice", "Thimatic",
      ]],
      [101, '招聘管理', [
        "Comeet", "Ellucian CRM Recruit", "JobberBase", "WP Job Openings", "uKnowva",
      ]],
      [154, '客服与工单', [
        "Combodo iTop", "DeskPro", "Freshworks CRM", "GLPI", "Gladly", "Help Scout", "Intercom",
        "Kapture CRM", "Kustomer", "Salesforce Service Cloud", "ServiceNow", "Zendesk", "osTicket",
        "otrs",
      ]],
      [155, '项目与团队协作', [
        "Asana", "Buildertrend", "CoConstruct", "Jive",
      ]],
      [156, '在线办公', [
        "Google Workspace", "Microsoft 365", "Open-Xchange App Suite",
      ]],
    ],
  },
  {
    domain: 'ecommerce',
    key: '电子商务',
    categories: [
      [6, '电商平台', [
        "Buy with Prime", "Cratejoy", "EasyDigitalDownloads", "GoKwik", "Iluria", "Moguta.CMS",
        "NewStore", "Nogin", "Paymenter", "Proximis Unified Commerce", "Reactive", "Recurate",
        "Shift4Shop", "ShopBase", "Spryker", "T1 Comercios", "Thelia", "Ubiliz", "Webzie",
        "Welcart", "WooCommerce", "nopStation",
      ]],
      [41, '支付处理', [
        "Klarna Checkout", "PayKickStart", "Plaid", "Plug&Pay", "SpurIT Partial Payments App",
        "SpurIT Recurring Payments App", "Vanco Payment Solutions",
      ]],
      [91, '先买后付', [
        "Affirm", "Afterpay", "Aplazame", "Bread", "ChargeAfter", "DivideBuy", "Divido", "Four",
        "Grab Pay Later", "KueskiPay", "Laterpay", "Mokka", "OpenPay", "Pace", "Paidy",
        "Partial.ly", "PayBright", "Payflex", "Payl8r", "Scalapay", "Sezzle", "Simpl", "SplitIt",
        "Spotii", "Tabby", "Tamara", "Zip", "mobicred",
      ]],
      [106, '跨境电商', [
        "DigitalRiver", "Exemptify",
      ]],
      [108, '电商前端', [
        "HulkApps Infinite Product Options", "Product Personalizer", "Proximis", "Syndeca",
        "Tapcart", "Threekit", "Zakeke Interactive Product Designer", "Zakeke Visual Customizer",
      ]],
      [111, '募款与捐赠', [
        "Buy me a coffee", "GiveWP", "Ko-fi", "Patreon",
      ]],
      [93, '预订与配送', [
        "Bentobox", "BeyondMenu", "Chinese Menu Online", "Eveve", "Hostmeapp", "Mangeznotez",
        "Popmenu", "Reserve In-Store", "SevenRooms", "SiteMinder",
      ]],
      [99, '物流运输', [
        "Narvar", "Packlink PRO",
      ]],
      [102, '退换货'],
      [104, '票务预订', [
        "Accesso", "Tiqets",
      ]],
      [107, '订单履约', [
        "Shoprunner",
      ]],
      [158, '商品渠道管理', [
        "ChannelAdvisor", "Lengow", "ShoppingFeeder",
      ]],
    ],
  },
]

export const primaryLabels = primaryGroups.flatMap(g => g.categories)

const primaryOverrides = new Map()
const primaryIds = new Set()
const domainByCategoryId = new Map()
for (const { domain, categories } of primaryGroups) {
  for (const [id, , names = []] of categories) {
    primaryIds.add(id)
    domainByCategoryId.set(id, domain)
    for (const name of names) primaryOverrides.set(name, id)
  }
}

export function primaryCategory(name, categories) {
  const override = primaryOverrides.get(name)
  if (override !== undefined) return override
  // Upstream HTTPArchive/wappalyzer ID 112 is "AI site generation", which maps to 159
  // to avoid colliding with StackWink's custom ID 112 ("全栈框架").
  if (categories.some(c => c.id === 112)) return 159
  return categories.find(c => c.id <= 111 && primaryIds.has(c.id))?.id ?? 19
}

export function primaryDomain(categoryId) {
  return domainByCategoryId.get(categoryId) || 'features'
}
