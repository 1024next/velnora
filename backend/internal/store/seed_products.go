package store

import (
	"fmt"
	"strings"
)

func titleFromSlug(slug string) string {
	parts := strings.Split(slug, "-")
	for i, part := range parts {
		if len(part) > 0 {
			parts[i] = strings.ToUpper(part[:1]) + part[1:]
		}
	}
	return strings.Join(parts, " ")
}

type productTemplate struct {
	slug    string
	name    string
	series  string
	summary string
	note    string
	spec    string
	origin  string
	scent   string
	burn    string
	unit    string
	price   int
	stock   int
}

func seedProducts() []Product {
	incenseList := []productTemplate{
		{"dusk-incense", "暮山线香", "暮色系列", "六个黄昏", "雪松与暖琥珀", "40 支 / 盒", "杭州", "雪松 · 琥珀 · 一点烟", "45 分钟 / 支", "盒", 128, 18},
		{"mist-oil", "晨雾精油", "清晨系列", "一滴就够", "白茶与湿石头", "15 ml", "杭州", "白茶 · 冷杉 · 雨水", "", "瓶", 198, 11},
		{"pine-cone-incense", "松烟塔香", "山林系列", "雨后松针气", "老松木与微甜树脂", "24 粒 / 罐", "丽水", "松针 · 乳香 · 苔藓", "25 分钟 / 粒", "罐", 156, 14},
		{"cedar-spray", "雪松织物喷雾", "日常系列", "睡前喷在枕边", "清冷雪松与佛手柑", "100 ml", "杭州", "雪松 · 佛手柑 · 白麝香", "", "瓶", 138, 22},
		{"sandalwood-stick", "老山檀线香", "沉香系列", "安静的木头味", "印度老山檀微甜", "36 支 / 筒", "厦门", "檀香 · 奶木 · 轻烟", "40 分钟 / 支", "筒", 188, 16},
		{"hinoki-oil", "扁柏复方精油", "山林系列", "像走进木屋", "日本扁柏与杜松", "15 ml", "杭州", "扁柏 · 杜松 · 苔藓", "", "瓶", 218, 9},
		{"vetiver-incense", "岩兰草线香", "大地系列", "潮湿的泥土气", "岩兰草根与广藿香", "40 支 / 盒", "杭州", "岩兰草 · 广藿香 · 橡木", "45 分钟 / 支", "盒", 142, 19},
		{"mugwort-cone", "端午艾草塔香", "节气系列", "干净的草本味", "三年陈艾与薄荷", "30 粒 / 罐", "蕲春", "陈艾 · 薄荷 · 苦橙叶", "20 分钟 / 粒", "罐", 98, 25},
		{"oolong-incense", "炭焙乌龙线香", "茶香系列", "一杯刚泡好的茶", "武夷岩茶与焙火香", "40 支 / 盒", "武夷山", "乌龙 · 焙火 · 桂花", "40 分钟 / 支", "盒", 136, 17},
		{"bergamot-spray", "佛手柑空间喷雾", "清晨系列", "推开窗的柑橘风", "意大利佛手柑与苦橙", "120 ml", "杭州", "佛手柑 · 苦橙 · 橙花", "", "瓶", 158, 20},
		{"agarwood-stick", "惠安沉香线香", "沉香系列", "清凉带一点甘甜", "天然惠安沉香粉", "30 支 / 筒", "海南", "沉香 · 凉意 · 蜜甜", "35 分钟 / 支", "筒", 298, 8},
		{"cypress-reed", "柏木无火藤条", "日常系列", "放进玄关刚好", "天然藤条慢挥发", "150 ml", "杭州", "柏木 · 鼠尾草 · 海盐", "", "瓶", 228, 13},
		{"osmanthus-incense", "秋桂线香", "节气系列", "十月的杭州街口", "干桂花与淡淡茶底", "40 支 / 盒", "杭州", "桂花 · 龙井 · 蜂蜜", "40 分钟 / 支", "盒", 126, 21},
		{"frankincense-resin", "阿曼乳香树脂", "树脂系列", "炭火熏出柑橘香", "原粒乳香配碳饼", "50 g", "杭州", "乳香 · 柠檬皮 · 松脂", "", "罐", 168, 12},
		{"bamboo-incense", "竹叶青线香", "山林系列", "雨后竹林的清气", "淡竹叶与绿茶末", "40 支 / 盒", "安吉", "竹叶 · 绿茶 · 露水", "40 分钟 / 支", "盒", 118, 24},
		{"neroli-oil", "苦橙花单方精油", "清晨系列", "温柔的白花香", "蒸馏苦橙花原液", "10 ml", "杭州", "橙花 · 绿叶 · 柑橘", "", "瓶", 248, 7},
		{"amber-sachet", "暖琥珀香囊", "随身系列", "挂在衣橱或车里", "亚麻布袋装天然香料", "35 g", "苏州", "琥珀 · 广藿香 · 桂皮", "", "只", 78, 30},
		{"moss-reed", "橡木苔无火扩香", "大地系列", "书房里的沉静气", "低挥发植物溶剂", "150 ml", "杭州", "橡木苔 · 雪松 · 胡椒", "", "瓶", 238, 10},
		{"camphor-block", "香樟木防潮块", "随身系列", "天然樟木护衣物", "无漆原木手工打磨", "6 块 / 袋", "江西", "樟木 · 木质 · 清辛", "", "袋", 68, 35},
		{"plum-incense", "寒梅线香", "节气系列", "冬日窗边的一点冷香", "腊梅与白檀木", "40 支 / 盒", "杭州", "腊梅 · 白檀 · 冷杉", "40 分钟 / 支", "盒", 132, 15},
		{"sage-bundle", "白鼠尾草香束", "草本系列", "大扫除后点一支", "自然风干整束", "2 束 / 盒", "云南", "鼠尾草 · 草本 · 轻烟", "", "盒", 88, 27},
		{"palo-santo", "秘鲁圣木条", "草本系列", "自带一点柠檬木香", "自然倒伏原木切条", "5 根 / 袋", "杭州", "圣木 · 柑橘 · 椰奶", "", "袋", 96, 23},
		{"lavender-spray", "薰衣草助眠喷雾", "日常系列", "轻柔不刺鼻", "高地薰衣草与洋甘菊", "100 ml", "伊犁", "薰衣草 · 洋甘菊 · 雪松", "", "瓶", 128, 19},
		{"blacktea-reed", "正山小种扩香", "茶香系列", "松烟与红茶暖意", "磨砂玻璃瓶配黑藤", "150 ml", "武夷山", "红茶 · 松烟 · 龙眼", "", "瓶", 218, 11},
		{"rosewood-incense", "花梨木线香", "沉香系列", "温润柔和的木甜", "海南花梨木粉", "40 支 / 盒", "海南", "花梨木 · 蜂蜜 · 沉木", "45 分钟 / 支", "盒", 166, 14},
	}

	vesselList := []productTemplate{
		{"porcelain-censer", "白瓷香器", "器皿系列", "接住落下的灰", "薄胎，手心能托住", "直径 9 cm", "德化", "", "", "只", 260, 7},
		{"stone-tray", "青石托盘", "器皿系列", "给杯子一个位置", "温润，不反光", "24 × 14 cm", "青田", "", "", "只", 320, 4},
		{"clay-mug", "粗陶咖啡杯", "器皿系列", "握在手里很暖", "手捏微瑕，哑光米白釉", "260 ml", "景德镇", "", "", "只", 148, 15},
		{"glass-carafe", "手吹冷水壶", "器皿系列", "桌边的一杯水", "高硼硅玻璃，耐冷热", "850 ml", "沧州", "", "", "只", 218, 9},
		{"brass-holder", "黄铜线香插", "器皿系列", "一枚沉甸甸的小铜座", "实心黄铜车制", "直径 3.2 cm", "永康", "", "", "只", 88, 28},
		{"celadon-cup", "龙泉青瓷品茗杯", "器皿系列", "釉色像雨后的山", "梅子青釉手工拉坯", "65 ml", "龙泉", "", "", "只", 128, 19},
		{"walnut-coaster", "黑胡桃木杯垫", "器皿系列", "隔热且越用越润", "北美黑胡桃木蜂蜡抛光", "直径 9.5 cm", "杭州", "", "", "对", 76, 32},
		{"stoneware-plate", "哑光釉点心盘", "器皿系列", "放两块茶点刚好", "高温炻瓷，微卷边", "直径 18 cm", "景德镇", "", "", "只", 136, 16},
		{"cast-iron-pot", "铸铁煮水壶", "器皿系列", "老铁壶煮水更软", "传统砂模铸造", "900 ml", "阳城", "", "", "把", 480, 5},
		{"bamboo-scoop", "老竹茶则", "器皿系列", "取茶顺手有节律", "五年老竹手工削制", "长 16 cm", "安吉", "", "", "支", 68, 24},
		{"ceramic-vase", "素烧小花插", "器皿系列", "插一枝干花或绿叶", "保留泥土颗粒感", "高 13 cm", "景德镇", "", "", "只", 158, 13},
		{"glass-teacup", "双层耐热玻璃杯", "器皿系列", "看茶汤颜色不烫手", "人工吹制轻薄款", "180 ml", "沧州", "", "", "只", 92, 22},
		{"copper-tray", "锻打红铜茶盘", "器皿系列", "锤纹随岁月包浆", "手工锻打紫铜", "20 × 12 cm", "杭州", "", "", "只", 298, 8},
		{"porcelain-gaiwan", "影青白瓷盖碗", "器皿系列", "出水利落不烫指", "薄胎透光，经典弧度", "130 ml", "景德镇", "", "", "套", 218, 12},
		{"wood-incense-box", "胡桃木卧香盒", "器皿系列", "防风落灰不散乱", "磁吸盒盖配防火棉", "23 × 3.5 cm", "杭州", "", "", "只", 168, 17},
		{"ceramic-bowl", "手工窑变饭碗", "器皿系列", "每一只釉纹都不同", "1300℃ 高温窑变", "直径 12 cm", "景德镇", "", "", "只", 112, 21},
		{"glass-pitcher", "公道杯分茶器", "器皿系列", "鹰嘴断水利落", "加厚高硼硅玻璃", "240 ml", "沧州", "", "", "只", 86, 26},
		{"slate-incense", "黑页岩香盘", "器皿系列", "粗犷石纹配细烟", "天然页岩手工敲边", "22 × 6 cm", "江西", "", "", "只", 128, 18},
		{"clay-teapot", "朱泥小茶壶", "器皿系列", "泡乌龙香高水甜", "原矿朱泥手工制", "140 ml", "宜兴", "", "", "把", 520, 4},
		{"ceramic-ashtray", "圆腹陶瓷香灰缸", "器皿系列", "塔香线香都能用", "内壁施釉好清洗", "直径 11 cm", "德化", "", "", "只", 142, 15},
		{"oak-tray", "白橡木早餐托盘", "器皿系列", "端一杯咖啡和面包", "榫卯结构轻巧耐用", "32 × 22 cm", "杭州", "", "", "只", 248, 10},
		{"glass-jar", "磨砂玻璃茶叶罐", "器皿系列", "避光密封存茶香", "硅胶密封木盖", "450 ml", "沧州", "", "", "只", 108, 20},
		{"porcelain-spoon", "白瓷咖啡勺", "器皿系列", "轻盈不刮杯壁", "高白瓷一体烧制", "长 14 cm", "德化", "", "", "支", 42, 40},
		{"ceramic-diffuser", "素陶扩香石", "器皿系列", "滴两滴精油放床头", "多孔吸香无须插电", "直径 6.5 cm", "景德镇", "", "", "枚", 78, 29},
		{"stone-paperweight", "寿山石镇纸", "器皿系列", "压住摊开的书页", "天然石纹手工抛光", "12 × 3 cm", "福州", "", "", "方", 188, 9},
	}

	textileList := []productTemplate{
		{"rain-cloth", "雨后手巾", "织物系列", "擦手刚刚好", "水洗亚麻，浅灰", "34 × 34 cm", "南通", "", "", "条", 86, 20},
		{"linen-cover", "亚麻盖布", "织物系列", "盖住一小张桌", "未漂白亚麻", "140 × 160 cm", "南通", "", "", "条", 146, 6},
		{"wool-throw", "美利奴盖毯", "织物系列", "沙发午睡刚好", "轻软不扎，燕麦色", "130 × 180 cm", "鄂尔多斯", "", "", "条", 460, 5},
		{"cotton-apron", "水洗棉围裙", "织物系列", "泡茶做饭都顺手", "交叉背带不勒肩", "均码", "南通", "", "", "件", 168, 12},
		{"linen-cushion", "亚麻抱枕套", "织物系列", "靠在沙发很透气", "隐形拉链可拆洗", "45 × 45 cm", "南通", "", "", "只", 118, 18},
		{"gauze-towel", "六层纱布浴巾", "织物系列", "越洗越蓬松柔软", "新疆长绒棉无荧光", "70 × 140 cm", "南通", "", "", "条", 158, 15},
		{"tea-cloth", "手工锁边茶巾", "织物系列", "吸水不掉毛", "粗支亚麻本白色", "30 × 45 cm", "杭州", "", "", "条", 58, 34},
		{"linen-curtain", "透光亚麻门帘", "织物系列", "风吹进来很轻", "自然垂坠感，米白", "85 × 150 cm", "绍兴", "", "", "片", 198, 10},
		{"canvas-tote", "重磅帆布托特袋", "织物系列", "装得下电脑和书", "16 安水洗帆布", "38 × 34 cm", "杭州", "", "", "只", 138, 22},
		{"wool-socks", "美利奴羊毛袜", "织物系列", "冬天在家光脚穿", "保暖不闷汗，深灰", "36–42 码", "诸暨", "", "", "双", 68, 30},
		{"linen-placemat", "亚麻餐垫", "织物系列", "铺出安静的餐桌", "双层加厚耐脏易洗", "32 × 45 cm", "南通", "", "", "对", 92, 24},
		{"silk-eyemask", "真丝遮光眼罩", "织物系列", "午休或出差带上", "22 姆米桑蚕丝", "均码", "杭州", "", "", "只", 168, 16},
		{"cotton-sheet", "水洗棉床笠", "织物系列", "裸睡亲肤不冰凉", "全棉针织，浅燕麦", "1.8 m 床", "南通", "", "", "件", 328, 9},
		{"linen-napkin", "亚麻餐巾", "织物系列", "褶皱本身就好看", "法国雨露麻纱线", "40 × 40 cm", "南通", "", "", "对", 88, 26},
		{"felt-coaster", "羊毛毡杯垫", "织物系列", "静音吸冷凝水", "3 mm 实心羊毛毡", "直径 10 cm", "杭州", "", "", "组", 56, 36},
		{"cotton-robe", "华夫格家居袍", "织物系列", "洗完澡披上很轻", "纯棉华夫格透气", "M / L", "南通", "", "", "件", 358, 7},
		{"linen-pillowcase", "亚麻枕套", "织物系列", "夏天枕着很凉爽", "信封式无拉链设计", "48 × 74 cm", "南通", "", "", "对", 148, 17},
		{"knit-blanket", "粗针棉线毯", "织物系列", "搭在椅背也好看", "100% 精梳棉织造", "120 × 160 cm", "南通", "", "", "条", 268, 11},
		{"linen-pouch", "抽绳亚麻收纳袋", "织物系列", "旅行分装衣物小物", "细密亚麻本色", "24 × 30 cm", "杭州", "", "", "组", 64, 29},
		{"table-runner", "手织棉麻桌旗", "织物系列", "茶席或餐桌中线", "流苏收尾，炭灰色", "30 × 180 cm", "绍兴", "", "", "条", 176, 13},
		{"cotton-slippers", "棉麻居家拖鞋", "织物系列", "安静不伤木地板", "静音麂皮绒鞋底", "36–43 码", "杭州", "", "", "双", 98, 25},
		{"linen-scarf", "轻薄亚麻围巾", "织物系列", "春秋早晚搭在肩上", "透气微皱，雾霾蓝", "65 × 190 cm", "绍兴", "", "", "条", 218, 12},
		{"cotton-handkerchief", "格纹纯棉手帕", "织物系列", "替代纸巾的日常", "80 支高密府绸", "42 × 42 cm", "杭州", "", "", "条", 48, 38},
		{"velvet-cushion", "灯芯绒靠垫", "织物系列", "秋冬季的暖触感", "粗条灯芯绒，焦糖色", "45 × 45 cm", "南通", "", "", "只", 136, 14},
		{"linen-duvet", "水洗亚麻被套", "织物系列", "四季皆宜的呼吸感", "天然亚麻预缩水洗", "200 × 230 cm", "南通", "", "", "件", 680, 5},
	}

	candleList := []productTemplate{
		{"amber-candle", "琥珀蜡烛", "灯烛系列", "烧到只剩一盏", "暖琥珀，无香精", "220 g", "杭州", "", "约 40 小时", "支", 168, 9},
		{"beeswax-taper", "蜂蜡细长烛", "灯烛系列", "晚餐桌上的微光", "天然蜂蜡，自带淡蜜香", "2 支 / 盒", "杭州", "", "约 8 小时 / 支", "对", 92, 26},
		{"fig-candle", "无花果香氛蜡烛", "灯烛系列", "青绿带一点奶甜", "大豆蜡，磨砂玻璃杯", "240 g", "杭州", "青无花果 · 椰奶 · 白雪松", "约 45 小时", "杯", 228, 13},
		{"brass-snuffer", "黄铜灭烛罩", "灯烛系列", "熄火不冒黑烟", "实心黄铜，随时间氧化", "长 18 cm", "永康", "", "", "支", 118, 16},
		{"cedar-candle", "雪松木芯蜡烛", "灯烛系列", "燃烧有轻微噼啪声", "天然木片烛芯", "200 g", "杭州", "雪松 · 柏木 · 广藿香", "约 38 小时", "杯", 198, 15},
		{"tea-candle", "白茶香氛蜡烛", "灯烛系列", "清淡耐闻不甜腻", "植物大豆蜡手工灌注", "180 g", "杭州", "白茶 · 佛手柑 · 麝香", "约 35 小时", "杯", 178, 19},
		{"wick-trimmer", "哑光黑灭烛剪", "灯烛系列", "修剪烛芯防黑烟", "不锈钢烤漆防落屑", "长 17.5 cm", "永康", "", "", "把", 86, 24},
		{"long-matches", "玻璃瓶长火柴", "灯烛系列", "点深杯蜡烛不烫手", "软木塞配侧身磷纸", "50 支 / 瓶", "杭州", "", "", "瓶", 58, 35},
		{"pillar-candle", "素面柱状蜂蜡烛", "灯烛系列", "无香纯净的暖黄光", "100% 精滤蜂蜡", "高 12 cm", "杭州", "", "约 50 小时", "支", 136, 17},
		{"sandal-candle", "檀木陶杯蜡烛", "灯烛系列", "烧完杯子可当茶杯", "景德镇手作粗陶杯", "210 g", "景德镇", "檀香 · 纸莎草 · 琥珀", "约 42 小时", "杯", 268, 10},
		{"citrus-candle", "苦橙叶香氛蜡烛", "灯烛系列", "清晨醒神的柑橘调", "冷压苦橙精油调香", "180 g", "杭州", "苦橙叶 · 葡萄柚 · 罗勒", "约 35 小时", "杯", 186, 18},
		{"tea-light-pack", "无烟大豆茶蜡", "灯烛系列", "温茶或小烛台备用", "透明阻燃杯，12 枚装", "12 枚 / 盒", "杭州", "", "约 4 小时 / 枚", "盒", 68, 32},
		{"glass-holder", "竖纹玻璃烛台", "灯烛系列", "灯光透过条纹很柔", "加厚吹制玻璃", "高 8 cm", "沧州", "", "", "只", 98, 21},
		{"rose-candle", "干玫瑰乌木蜡烛", "灯烛系列", "沉稳不粉气的花香", "大马士革玫瑰与乌木", "220 g", "杭州", "玫瑰 · 乌木 · 丁香", "约 42 小时", "杯", 248, 11},
		{"pine-candle", "冬日松林蜡烛", "灯烛系列", "像壁炉边的冷杉", "西伯利亚冷杉与松脂", "200 g", "杭州", "冷杉 · 松针 · 桦木", "约 38 小时", "杯", 196, 14},
		{"ceramic-holder", "白瓷细烛托", "灯烛系列", "稳稳插住细长蜂蜡", "宽边接蜡不弄脏桌", "直径 8.5 cm", "德化", "", "", "只", 112, 20},
		{"vetiver-candle", "烟熏岩兰草蜡烛", "灯烛系列", "雨夜读一本书的伴侣", "烟熏木质调大豆蜡", "220 g", "杭州", "岩兰草 · 烟草叶 · 雪松", "约 42 小时", "杯", 218, 12},
		{"mini-candle-set", "四季迷你蜡烛礼盒", "灯烛系列", "一次试完四款当家香", "60 g × 4 支装", "240 g", "杭州", "白茶 · 雪松 · 无花果 · 琥珀", "约 48 小时", "盒", 258, 13},
		{"brass-plate", "黄铜圆烛盘", "灯烛系列", "承托柱状蜡烛与火柴", "拉丝实心黄铜", "直径 11 cm", "永康", "", "", "只", 128, 16},
		{"lavender-candle", "晚安薰衣草蜡烛", "灯烛系列", "睡前点半小时很放松", "法国薰衣草与洋甘菊", "180 g", "杭州", "薰衣草 · 洋甘菊 · 顿加豆", "约 35 小时", "杯", 176, 22},
		{"osmanthus-candle", "金桂茶香蜡烛", "灯烛系列", "秋夜窗台的桂花甜", "天然桂花净油调配", "200 g", "杭州", "金桂 · 乌龙 · 杏仁", "约 38 小时", "杯", 188, 18},
		{"stone-holder", "洞石茶蜡座", "灯烛系列", "天然孔洞质感温润", "意大利米黄洞石切割", "直径 7 cm", "杭州", "", "", "只", 138, 15},
		{"leather-candle", "旧书皮革蜡烛", "灯烛系列", "像旧书店的安静气味", "雪松、麂皮与一点香草", "220 g", "杭州", "麂皮 · 纸张 · 广藿香", "约 42 小时", "杯", 238, 9},
		{"candle-warmer", "暖光融蜡灯", "灯烛系列", "无明火调光慢扩香", "胡桃木底座配无级调光", "高 29 cm", "杭州", "", "", "盏", 328, 8},
		{"sage-candle", "海盐鼠尾草蜡烛", "灯烛系列", "海风吹过的干净气息", "大豆蜡配纯棉无铅芯", "200 g", "杭州", "海盐 · 鼠尾草 · 漂流木", "约 38 小时", "杯", 192, 17},
	}

	nextID := 1001
	slugToID := make(map[string]string, 1000)

	type editionSpec struct {
		suffixZh   string
		suffixEn   string
		priceDelta int
		stockDelta int
	}
	editions := []editionSpec{
		{"", "", 0, 0},
		{" · 典藏版", " Reserve Edition", 30, -2},
		{" · 礼盒装", " Gift Box", 58, 4},
		{" · 便携装", " Travel Size", -28, 12},
		{" · 工作室限定", " Studio Limited", 45, -4},
		{" · 节气款", " Seasonal Edition", 18, 6},
		{" · 匠人手制", " Artisan Craft", 66, -3},
		{" · 双人分享装", " Duo Set", 88, 5},
		{" · 居家套装", " Home Set", 110, 3},
		{" · 环保补充装", " Refill Pack", -36, 16},
	}

	pickImages := func(cat string, idx int) []string {
		pool := categoryPhotoPool[cat]
		if len(pool) == 0 {
			return nil
		}
		n := len(pool)
		return []string{
			pool[idx%n],
			pool[(idx+3)%n],
			pool[(idx+7)%n],
			pool[(idx+11)%n],
		}
	}

	build := func(cat, label string, list []productTemplate) []Product {
		out := make([]Product, 0, len(list)*len(editions))
		for edIdx, ed := range editions {
			for itemIdx, t := range list {
				idStr := fmt.Sprintf("%d", nextID)
				nextID++
				if edIdx == 0 {
					slugToID[t.slug] = idStr
				}
				price := t.price + ed.priceDelta
				if price < 28 {
					price = 28
				}
				stock := t.stock + ed.stockDelta + (edIdx*3)%9
				if stock < 3 {
					stock = 3
				}
				imgs := pickImages(cat, itemIdx*5+edIdx*7)
				cover := ""
				if len(imgs) > 0 {
					cover = imgs[0]
				}
				p := Product{
					ID:            idStr,
					Name:          t.name + ed.suffixZh,
					Category:      cat,
					CategoryLabel: label,
					Price:         price,
					Unit:          t.unit,
					Series:        t.series,
					Summary:       t.summary,
					Note:          t.note,
					Spec:          t.spec,
					Origin:        t.origin,
					Scent:         t.scent,
					Stock:         stock,
					Burn:          t.burn,
					Image:         cover,
					Images:        imgs,
					NameEn:        titleFromSlug(t.slug) + ed.suffixEn,
					SummaryEn:     fmt.Sprintf("Handcrafted %s piece from Velnora Studio", cat),
					NoteEn:        "Small-batch studio edition",
					SeriesEn:      "Studio Collection",
				}
				if edIdx == 0 {
					if t.slug == "dusk-incense" {
						p.Featured = true
						p.PairsWith = "porcelain-censer"
					} else if t.slug == "porcelain-censer" {
						p.PairsWith = "dusk-incense"
					} else if t.slug == "pine-cone-incense" {
						p.PairsWith = "stone-tray"
					} else if t.slug == "amber-candle" {
						p.PairsWith = "brass-snuffer"
					}
				}
				out = append(out, p)
			}
		}
		return out
	}

	all := make([]Product, 0, 1000)
	all = append(all, build("scent", "香品与艾草", incenseList)...)
	all = append(all, build("tableware", "茶器与香具", vesselList)...)
	all = append(all, build("textile", "家居布艺", textileList)...)
	candleProducts := build("light", "灯烛", candleList)
	for i := range candleProducts {
		product := &candleProducts[i]
		if strings.TrimSpace(product.Burn) != "" {
			product.Category = "scent"
			product.CategoryLabel = "香品与艾草"
			product.Series = strings.Replace(product.Series, "灯烛系列", "香氛蜡烛系列", 1)
			product.SummaryEn = "Hand-poured scented candle from Velnora Studio"
			product.SeriesEn = "Scented Candles"
		} else {
			product.Category = "textile"
			product.CategoryLabel = "家居布艺"
			product.Series = strings.Replace(product.Series, "灯烛系列", "家居系列", 1)
			product.SummaryEn = "Handcrafted home accessory from Velnora Studio"
			product.SeriesEn = "Home Objects"
		}
	}
	all = append(all, candleProducts...)
	for i := range all {
		if all[i].PairsWith != "" {
			if targetID, ok := slugToID[all[i].PairsWith]; ok {
				all[i].PairsWith = targetID
			}
		}
	}
	return append(all, seedDemoProducts(vesselList, textileList)...)
}

// seedDemoProducts adds an explicitly labeled, non-purchasable demo catalog for admin workflows.
func seedDemoProducts(vesselList, textileList []productTemplate) []Product {
	teaList := []productTemplate{
		{"demo-longjing", "明前龙井示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 168, 0},
		{"demo-biluo", "碧螺春示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 158, 0},
		{"demo-maofeng", "黄山毛峰示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 148, 0},
		{"demo-yunwu", "庐山云雾示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 138, 0},
		{"demo-anji", "安吉白茶示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 188, 0},
		{"demo-taiping", "太平猴魁示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 218, 0},
		{"demo-anjixi", "信阳毛尖示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 128, 0},
		{"demo-mengding", "蒙顶甘露示例茶", "春茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 178, 0},
		{"demo-zhengshan", "正山小种示例茶", "红茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 148, 0},
		{"demo-jinjunmei", "金骏眉示例茶", "红茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 288, 0},
		{"demo-dianhong", "滇红工夫示例茶", "红茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 138, 0},
		{"demo-qimen", "祁门红茶示例茶", "红茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 168, 0},
		{"demo-dahongpao", "大红袍示例茶", "乌龙系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 198, 0},
		{"demo-tieguanyin", "铁观音示例茶", "乌龙系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 158, 0},
		{"demo-dancong", "凤凰单丛示例茶", "乌龙系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 188, 0},
		{"demo-rougui", "武夷肉桂示例茶", "乌龙系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 208, 0},
		{"demo-shuixian", "武夷水仙示例茶", "乌龙系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 178, 0},
		{"demo-puer-raw", "普洱生茶示例饼", "普洱系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "357 g", "演示产地", "", "", "饼", 298, 0},
		{"demo-puer-ripe", "普洱熟茶示例饼", "普洱系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "357 g", "演示产地", "", "", "饼", 268, 0},
		{"demo-white-peony", "白牡丹示例茶", "白茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 168, 0},
		{"demo-shoumei", "寿眉示例茶", "白茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "100 g", "演示产地", "", "", "罐", 148, 0},
		{"demo-yellow", "君山银针示例茶", "黄茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "30 g", "演示产地", "", "", "罐", 238, 0},
		{"demo-dark", "安化黑茶示例砖", "黑茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "250 g", "演示产地", "", "", "砖", 198, 0},
		{"demo-jasmine", "茉莉花茶示例茶", "花茶系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "50 g", "演示产地", "", "", "罐", 118, 0},
		{"demo-herbal", "草本拼配示例茶", "草本系列", "演示商品，仅供后台目录预览", "虚构商品信息，不代表真实供货", "40 g", "演示产地", "", "", "罐", 98, 0},
	}

	const variants = 10
	products := make([]Product, 0, 1000)
	groups := []struct {
		category string
		label    string
		series   string
		list     []productTemplate
		imageKey string
	}{
		{"scent", "香品与艾草", "香品与艾草演示系列", demoScentTemplates(), "scent"},
		{"tea", "茶叶与饮品", "茶与饮品演示系列", teaList, "tableware"},
		{"tableware", "茶器与香具", "茶器与香具演示系列", vesselList, "tableware"},
		{"textile", "家居布艺", "家居布艺演示系列", textileList, "textile"},
	}
	for groupIndex, group := range groups {
		for itemIndex, template := range group.list {
			for variant := 0; variant < variants; variant++ {
				id := groupIndex*250 + itemIndex*variants + variant + 1
				name := fmt.Sprintf("【演示】%s · %02d", template.name, variant+1)
				images := demoImages(group.imageKey, itemIndex*variants+variant)
				image := ""
				if len(images) > 0 {
					image = images[0]
				}
				products = append(products, Product{
					ID:            fmt.Sprintf("demo-%04d", id),
					Name:          name,
					Category:      group.category,
					CategoryLabel: group.label,
					Price:         template.price + variant*5,
					Unit:          template.unit,
					Series:        group.series,
					Summary:       "演示商品，仅供后台目录预览，不代表真实供货",
					Note:          "虚构演示数据；上架前请替换商品信息、价格、库存与图片",
					Spec:          template.spec,
					Origin:        "演示数据",
					Stock:         0,
					Image:         image,
					Images:        images,
					NameEn:        fmt.Sprintf("[Demo] %s · %02d", titleFromSlug(template.slug), variant+1),
					SummaryEn:     "Demo listing only. Not a real product or offer.",
					NoteEn:        "Replace product details, price, stock, and images before listing.",
					SeriesEn:      "Demo Collection",
				})
			}
		}
	}
	return products
}

func demoScentTemplates() []productTemplate {
	return []productTemplate{
		{"demo-incense-01", "沉香线香", "", "", "", "30 支 / 筒", "", "", "", "筒", 168, 0},
		{"demo-incense-02", "檀木线香", "", "", "", "40 支 / 盒", "", "", "", "盒", 148, 0},
		{"demo-incense-03", "桂花香篆", "", "", "", "12 枚 / 盒", "", "", "", "盒", 128, 0},
		{"demo-incense-04", "艾草香锥", "", "", "", "20 粒 / 罐", "", "", "", "罐", 88, 0},
		{"demo-incense-05", "陈艾艾条", "", "", "", "5 支 / 盒", "", "", "", "盒", 98, 0},
		{"demo-incense-06", "艾草足浴包", "", "", "", "10 包 / 盒", "", "", "", "盒", 78, 0},
		{"demo-incense-07", "艾草香囊", "", "", "", "1 只", "", "", "", "只", 58, 0},
		{"demo-incense-08", "天然乳香树脂", "", "", "", "30 g", "", "", "", "罐", 138, 0},
		{"demo-incense-09", "草本盘香", "", "", "", "24 盘 / 盒", "", "", "", "盒", 108, 0},
		{"demo-incense-10", "无火藤条香薰", "", "", "", "100 ml", "", "", "", "瓶", 178, 0},
		{"demo-incense-11", "大豆香氛蜡烛", "", "", "", "180 g", "", "", "", "杯", 168, 0},
		{"demo-incense-12", "织物香氛喷雾", "", "", "", "100 ml", "", "", "", "瓶", 118, 0},
		{"demo-incense-13", "艾草热敷包", "", "", "", "1 只", "", "", "", "只", 88, 0},
		{"demo-incense-14", "艾绒坐垫", "", "", "", "1 只", "", "", "", "只", 198, 0},
		{"demo-incense-15", "艾草泡脚桶包", "", "", "", "8 包 / 盒", "", "", "", "盒", 68, 0},
		{"demo-incense-16", "柏木香片", "", "", "", "3 片 / 组", "", "", "", "组", 48, 0},
		{"demo-incense-17", "安息香香粉", "", "", "", "20 g", "", "", "", "罐", 98, 0},
		{"demo-incense-18", "艾草暖宫贴示例", "", "", "", "6 片 / 盒", "", "", "", "盒", 68, 0},
		{"demo-incense-19", "香氛精油", "", "", "", "10 ml", "", "", "", "瓶", 128, 0},
		{"demo-incense-20", "天然香木片", "", "", "", "5 片 / 袋", "", "", "", "袋", 58, 0},
		{"demo-incense-21", "艾草枕芯填充包", "", "", "", "200 g", "", "", "", "包", 78, 0},
		{"demo-incense-22", "线香体验组合", "", "", "", "3 筒 / 盒", "", "", "", "盒", 218, 0},
		{"demo-incense-23", "艾叶草本香包", "", "", "", "2 只 / 组", "", "", "", "组", 68, 0},
		{"demo-incense-24", "香氛补充液", "", "", "", "200 ml", "", "", "", "瓶", 138, 0},
		{"demo-incense-25", "艾草灸贴体验装", "", "", "", "8 贴 / 盒", "", "", "", "盒", 88, 0},
	}
}

func demoImages(category string, idx int) []string {
	pool := categoryPhotoPool[category]
	if len(pool) == 0 {
		return nil
	}
	return []string{pool[idx%len(pool)]}
}
