// ============================================================================
// 06_lore_and_missions.js — Pure 10-Bridge Cinema Tours + 5 Story Contracts + Arsenal
// ============================================================================

const BRIDGE_LORE = [
  {
    id: 'B1', mentorName: '陈教授', mentorColor: '#38bdf8',
    benchmark: '京沪高铁 32m/40m 标准化预制简支箱梁/T梁桥',
    forcePath: '车辆荷载 → 桥面板与五片 T 梁肋板 → 横隔板横向分担 → 板式橡胶支座 → 盖梁双柱墩',
    highlight: '静定结构对地基不均匀沉降完全免疫，是全国公路与高铁数量最多的“基石桥型”。',
    shots: [
      { s: -440, lat: 24, yOff: 4, lookS: -440, lookLat: 0, lookYOff: -1, stress: false, title: '全景概览：六跨 40m 简支 T 梁', text: '清河简支T梁桥由 6 孔独立 40 米预制 T 梁拼接而成，每跨之间留有伸缩缝，结构受力清晰干脆。' },
      { s: -435, lat: 14, yOff: -3.5, lookS: -440, lookLat: 0, lookYOff: -1.4, stress: false, title: '仰视梁底：五片主梁与横隔板', text: '桥下可见五片“T”形主梁与横向隔板组成的格子梁系，横隔板让单侧车道的重压被五片梁共同分担。' },
      { s: -400, lat: 10, yOff: -2.6, lookS: -400, lookLat: 0, lookYOff: -2.2, stress: false, title: '墩顶核心：板式橡胶支座', text: '每片主梁端部下方黑色的垫块就是板式橡胶支座——竖向抗压极硬、水平靠橡胶剪切吸收热胀冷缩。' },
      { s: -455, lat: 22, yOff: 6, lookS: -440, lookLat: 0, lookYOff: -1, stress: true, title: '有限元透视：上压下拉', text: '打开应力透视可见：简支梁跨中底部橙红受拉、顶部受压，而两侧双柱墩以蓝色轴向受压为主。' }
    ]
  },
  {
    id: 'B2', mentorName: '林总工', mentorColor: '#60a5fa',
    benchmark: '江阴辅航道桥、京沪高速大跨变截面连续箱梁',
    forcePath: '活载 → 闭口抗扭箱梁 → 支点根部负弯矩受拉 → 盆式橡胶支座 → 主墩承台',
    highlight: '支点高、跨中矮的抛物线底板贴合弯矩包络规律，配合黄色挂篮对称悬臂施工。',
    shots: [
      { s: -440, lat: 36, yOff: 5, lookS: -440, lookLat: 0, lookYOff: -2, stress: false, title: '优雅弧线：65+110+65m 变截面箱梁', text: '主跨长达 110 米，梁底呈现出优美的抛物线弧度：主墩处高达 6.4 米，跨中轻盈收窄至 2.5 米。' },
      { s: -512, lat: 16, yOff: 4, lookS: -512, lookLat: 0, lookYOff: 1, stress: false, title: '建造神器：黄色菱形悬臂挂篮', text: '侧跨展示的黄色菱形钢架就是“空中造桥机”挂篮，依靠已浇箱梁承重，一节节对称向前悬臂浇筑。' },
      { s: -495, lat: 18, yOff: -4.5, lookS: -495, lookLat: 0, lookYOff: -3.5, stress: false, title: '0 号块根部与盆式支座', text: '主墩上方巨大的 0 号块承受全桥最大负弯矩，顶部密布纵向预应力钢束防止顶板开裂。' },
      { s: -440, lat: 34, yOff: 8, lookS: -440, lookLat: 0, lookYOff: -1.5, stress: true, title: '应力流透视：连续体系传力', text: '红色与金色标注了支点顶板预应力受拉与跨中弯曲峰值，蓝色代表主墩与箱梁底板的强大受压区。' }
    ]
  },
  {
    id: 'B3', mentorName: '苏高工', mentorColor: '#fb923c',
    benchmark: '贵州北盘江大桥、重庆万州长江大桥',
    forcePath: '桥面纵梁 → 拱上竖向立柱 → 悬链线主拱圈(受压) → 两岸悬崖岩石拱座',
    highlight: '天然V型岩石峡谷的最佳答案：利用坚硬岩壁直接顶住拱脚水平推力。',
    shots: [
      { s: 0, lat: 46, yOff: 6, lookS: 0, lookLat: 0, lookYOff: -6, stress: false, title: '飞跃深谷：150m 上承式悬链线拱桥', text: '整座拱桥飞跨 180 米峡谷水面，主拱圈采用悬链线线形，把桥面重量几乎全部转化为沿拱轴线的压力。' },
      { s: -74, lat: 24, yOff: -9, lookS: -78, lookLat: 0, lookYOff: -12, stress: false, title: '基岩力量：悬崖岩石拱座', text: '主拱两端牢牢抵在两岸深处的混凝土拱座与花岗岩体上，岩石直接吃掉数万吨水平推力。' },
      { s: 25, lat: 22, yOff: -4, lookS: 10, lookLat: 0, lookYOff: -6, stress: false, title: '拱上立柱与横撑骨架', text: '排架式拱上立柱把高处 21.5m 桥面荷载笔直传给主拱圈，拱间横撑保证横向抗风不侧倾。' },
      { s: 0, lat: 46, yOff: 10, lookS: 0, lookLat: 0, lookYOff: -6, stress: true, title: '受力透视：全拱蓝压之美', text: '拱桥被称为“抗压之王”，在透视模式下可见主拱圈与立柱呈现一片深沉有力的受压蓝色！' }
    ]
  },
  {
    id: 'B4', mentorName: '吴总工', mentorColor: '#2563eb',
    benchmark: '上海卢浦大桥、南京大胜关高铁长江大桥',
    forcePath: '桥面横梁 → 高强垂直吊杆(受拉) → 内倾提篮式CFST拱肋(受压) → 纵向系杆自平衡',
    highlight: '把拱的水平推力用桥面“系杆”自己拉住，软土地基也能修大跨拱桥！',
    shots: [
      { s: -440, lat: 38, yOff: 16, lookS: -440, lookLat: 0, lookYOff: 8, stress: false, title: '城市地标：提篮式钢管混凝土系杆拱', text: '两片蓝色钢管混凝土拱肋向内倾斜 8 度形成优雅“提篮”造型，跨度 150 米，抗侧倾稳定性翻倍。' },
      { s: -440, lat: 14, yOff: 20, lookS: -440, lookLat: 0, lookYOff: 22, stress: false, title: '套箍黑科技：钢管+核心混凝土', text: '外层钢管紧箍内部混凝土使其处于三向受压状态，抗压强度成倍飙升。' },
      { s: -510, lat: 18, yOff: 3, lookS: -512, lookLat: 0, lookYOff: 0, stress: false, title: '自平衡玄机：系杆锚固端', text: '拱脚推力直接传给沿着桥面走的高强系杆梁内部消化，外部桥墩只受竖向荷载。' },
      { s: -440, lat: 38, yOff: 14, lookS: -440, lookLat: 0, lookYOff: 8, stress: true, title: '一蓝一红：拱压杆拉', text: '蓝色拱肋受压如弓背，红色吊杆与系杆受拉如弓弦，展现绝妙力学平衡。' }
    ]
  },
  {
    id: 'B5', mentorName: '赵总工', mentorColor: '#94a3b8',
    benchmark: '武汉长江大桥、沪苏通长江公铁大桥',
    forcePath: '桥面纵横梁 → 下弦节点板 → 华伦斜腹杆(拉压交替) → 上弦受压/下弦受拉',
    highlight: '镂空三角形杆件自重轻、风阻低、承载力极高，重型公铁两用桥首选！',
    shots: [
      { s: -440, lat: 36, yOff: 8, lookS: -440, lookLat: 0, lookYOff: 3, stress: false, title: '钢铁骨架：三跨 80m 华伦钢桁架', text: '全桥由连续等腰三角形钢杆件拼装而成，通透镂空既减轻自重又减小风压。' },
      { s: -440, lat: 6, yOff: 3.5, lookS: -460, lookLat: 0, lookYOff: 4, stress: false, title: '穿行其中：下承式行车视角', text: '桥面位于桁架底部，高强螺栓节点板与交叉风撑从头顶掠过，工业美学拉满。' },
      { s: -550, lat: 16, yOff: 6, lookS: -550, lookLat: 0, lookYOff: 5, stress: false, title: '横向卫士：端斜桥门架', text: '每孔两端的橙色刚性门架将顶部风荷载和列车摇摆力安全导回支座。' },
      { s: -440, lat: 34, yOff: 9, lookS: -440, lookLat: 0, lookYOff: 3, stress: true, title: '轴力透视：上压下红拉', text: '清晰呈现上弦杆蓝色受压、下弦与拉腹杆红色受拉的经典桁架内力分布。' }
    ]
  },
  {
    id: 'B6', mentorName: '马教授', mentorColor: '#f59e0b',
    benchmark: '贵州赫章特大桥（195m高墩）、重庆石板坡复线桥',
    forcePath: '箱梁荷载 → 墩梁固结节点 → 双肢薄壁柔性高墩(释放温度应力) → 承台',
    highlight: '取消主墩支座，把粗墩拆成“两片薄壁”，抗倾覆又柔韧适应热胀冷缩。',
    shots: [
      { s: -450, lat: 38, yOff: 4, lookS: -450, lookLat: 0, lookYOff: -5, stress: false, title: '峡湾巨构：55+110+55m 连续刚构', text: '将变截面箱梁与水中高墩直接浇筑为一体（墩梁固结），抗震整体性极强。' },
      { s: -505, lat: 20, yOff: -8, lookS: -505, lookLat: 0, lookYOff: -9, stress: false, title: '刚柔并济：双肢薄壁柔性高墩', text: '主墩由两片 1.35m 厚薄壁加横系梁组成——顺桥向柔软不怕热胀冷缩，抗倾覆力臂又大。' },
      { s: -395, lat: 18, yOff: -2, lookS: -395, lookLat: 0, lookYOff: -3, stress: false, title: '合龙顶推黑科技', text: '合龙前对两高墩施加相向水平顶推力，预先抵消后期混凝土收缩徐变应力。' },
      { s: -450, lat: 38, yOff: 6, lookS: -450, lookLat: 0, lookYOff: -6, stress: true, title: '刚构透视：框架协同受力', text: '箱梁、固结节点与双薄壁高墩形成一个连续抗弯抗震的门式空间刚架。' }
    ]
  },
  {
    id: 'B7', mentorName: '陆院士团队', mentorColor: '#f43f5e',
    benchmark: '苏通长江大桥（1088m）、常泰长江公铁大桥',
    forcePath: '桥面活载 → 扁平风嘴钢箱梁 → 64 根扇形斜拉索(受拉) → 88m 钻石主塔(轴压)',
    highlight: '64 根斜拉索如巨手托住流线型风嘴钢箱梁，实现千米级超大跨径！',
    shots: [
      { s: 440, lat: 52, yOff: 24, lookS: 440, lookLat: 0, lookYOff: 18, stress: false, title: '海湾琴弦：双塔双索面斜拉桥', text: '两座 88 米钻石型主塔巍然矗立，64 根扇形斜拉索稳稳吊起 240 米桥面。' },
      { s: 380, lat: 16, yOff: 56, lookS: 380, lookLat: 0, lookYOff: 52, stress: false, title: '88m 钻石主塔与索塔锚固', text: '主塔上部收拢成钻石造型抗扭极佳，所有斜拉索竖向分力在这里汇总为轴向压力。' },
      { s: 440, lat: 18, yOff: 0.5, lookS: 440, lookLat: 0, lookYOff: -1, stress: false, title: '流线气动风嘴抑振', text: '钢箱梁两侧做成尖锐三角形“风嘴”，引导海风平顺绕流，彻底抑制卡门涡振。' },
      { s: 440, lat: 50, yOff: 26, lookS: 440, lookLat: 0, lookYOff: 16, stress: true, title: '透视琴弦：拉索红光与主塔蓝压', text: '所有斜拉索呈高亮受拉红色，而高耸主塔呈深蓝轴压，力学分工一目了然。' }
    ]
  },
  {
    id: 'B8', mentorName: '张总师', mentorColor: '#ea580c',
    benchmark: '深中通道伶仃洋大桥（1666m）、张靖皋长江大桥（2300m）',
    forcePath: '加劲桁梁 → 垂直吊索 → 抛物线主缆(核心受拉) → 塔顶主索鞍 → 重力式锚碇',
    highlight: '人类跨越大海海峡的终极桥型！可乘直升机登上 105m 塔顶俯瞰全湾并高空跳伞！',
    shots: [
      { s: 120, lat: 72, yOff: 32, lookS: 120, lookLat: 0, lookYOff: 22, stress: false, title: '跨海长虹：80+200+80m 金门式悬索桥', text: '朱红色门式主塔高达 98 米，两根粗壮抛物线主缆飞越东海海峡。' },
      { s: -72, lat: 24, yOff: 8, lookS: -72, lookLat: 0, lookYOff: 2, stress: false, title: '压舱巨兽：岸边重力式锚碇', text: '主缆上数万吨的拉力全靠两岸几十万吨级混凝土重力式锚碇用自重死死压住！' },
      { s: 20, lat: 20, yOff: 86, lookS: 20, lookLat: 0, lookYOff: 84, stress: false, title: '百米云端：塔顶铸钢主索鞍', text: '主缆翻越 98 米主塔顶端躺在铸钢主索鞍槽道内，将垂直荷载顺滑传给塔柱。' },
      { s: 120, lat: 70, yOff: 36, lookS: 120, lookLat: 0, lookYOff: 20, stress: true, title: '重力刚度：主缆吊索全红受拉', text: '红色主缆与吊索编织成超级悬吊网，朱红主塔以蓝色巨柱支撑起整片海峡天空。' }
    ]
  },
  {
    id: 'B9', mentorName: '周博士', mentorColor: '#a855f7',
    benchmark: '天津富民桥、宁波外滩大桥',
    forcePath: '桥面偏心荷载 → 空间扭曲索面 → 16° 倾斜独塔自重平衡反力 → 巨型承台',
    highlight: '斜塔就像拔河时后仰的巨人，用自身倾斜重力平衡另一侧拉索，力与美完美融合！',
    shots: [
      { s: 440, lat: 44, yOff: 22, lookS: 440, lookLat: -4, lookYOff: 18, stress: false, title: '雕塑地标：68m 倾斜独塔空间桥', text: '68 米独塔向一侧优雅倾斜 16 度，配合金色空间扭索面宛如海湾风帆。' },
      { s: 440, lat: 24, yOff: 4, lookS: 440, lookLat: 8, lookYOff: 0, stress: false, title: '新月观景挑台与空间抗扭', text: '中央外挑出新月形观景平台，非对称空间拉索有效抵抗偏心人群荷载扭矩。' },
      { s: 440, lat: 28, yOff: 32, lookS: 440, lookLat: -10, lookYOff: 38, stress: false, title: '背倾自重平衡原理', text: '倾斜塔身重心偏向背侧，正好抵消主跨侧斜拉索的巨大水平拉力！' },
      { s: 440, lat: 42, yOff: 24, lookS: 440, lookLat: -4, lookYOff: 16, stress: true, title: '扭转透视：空间力流交响', text: '金色拉索化为炽热受拉线条，与倾斜白塔的受压蓝色形成鲜明对比。' }
    ]
  },
  {
    id: 'B10', mentorName: '郭工', mentorColor: '#10b981',
    benchmark: '天津海河响螺湾开启桥、伦敦塔桥',
    forcePath: '合拢态(插入剪力锁)；开启态(双叶绕耳轴旋转 65°，尾端 420t 配重平衡力矩)',
    highlight: '两片桥叶翘起 65° 放行海轮，更是驾驶法拉利氮气飞跃的绝佳特技跳台！',
    shots: [
      { s: 440, lat: 42, yOff: 14, lookS: 440, lookLat: 0, lookYOff: 6, stress: false, title: '机械奇观：68m 双叶立转开启桥', text: '中央 68 米分为南北两片活动钢桥叶，大型货轮通过时自动落杆并高高翘起 65°！' },
      { s: 406, lat: 18, yOff: 3, lookS: 406, lookLat: 0, lookYOff: -1, stress: false, title: '耳轴与 420 吨配重玄机', text: '每片桥叶尾部藏着 420 吨配重块和半圆齿轮，使重心落于耳轴附近，小小液压缸就能翘起千吨大桥。' },
      { s: 440, lat: 24, yOff: 6, lookS: 440, lookLat: 0, lookYOff: 4, stress: false, title: '跨中剪力锁与交通联锁', text: '合拢后跨中剪力锁保证两半跨挠度连续，消除车辆接缝跳车。' },
      { s: 440, lat: 42, yOff: 16, lookS: 440, lookLat: 0, lookYOff: 8, stress: true, title: '动态受力切换透视', text: '点击下方按钮即可现场升降实景开启桥观摩，甚至开超跑凌空飞越！' }
    ]
  }
];

// 5-Chapter GTA Story Action Contracts
const STORY_MISSIONS = [
  {
    id: 'M1',
    chapter: '第一章：码头夺车令',
    reward: 12000,
    desc: '南港走私团伙扣押了一台鎏金法拉利 458！消灭码头守卫，夺回超跑并沿 B7 斜拉桥飙回极速改装车行。',
    stages: [
      { type: 'eliminate', label: '消灭南港码头走私守卫', targetPos: [-345, 6.0, 595], count: 4 },
      { type: 'reach', label: '驾驶法拉利飙过 B7 斜拉桥并停入极速车行', targetPos: [-58, 6.0, -52], radius: 9.0, requireCar: true }
    ]
  },
  {
    id: 'M2',
    chapter: '第二章：开启桥生死飞跃',
    reward: 15000,
    desc: 'B10 海港开启桥已全角升起！驾驶超跑按住 Shift 开启氮气加速冲上跳台，飞越 68 米断桥飞抵南岸港口！',
    stages: [
      { type: 'bascule_jump', label: '冲上 B10 开启桥跳台并飞跃到达南岸', targetPos: [180, 11.5, 495], radius: 26.0, openBascule: true }
    ]
  },
  {
    id: 'M3',
    chapter: '第三章：铁翼风暴（武装直升机空袭）',
    reward: 20000,
    desc: '驾驶广场停机坪的阿帕奇武装直升机升空，使用 30mm 机炮(左键)与追踪火箭(右键)摧毁东海 B8 大桥下方的走私船与卡车！',
    stages: [
      { type: 'heli_strike', label: '驾驶武装直升机摧毁 3 个 B8 海峡走私目标', targetPos: [780, 22.0, 120], count: 3 }
    ]
  },
  {
    id: 'M4',
    chapter: '第四章：百米索塔暗影狙击',
    reward: 25000,
    desc: '乘直升机降落至 B8 跨海悬索桥 105m 北塔顶端，拔出狙击枪远程肃清对岸锚碇黑帮头目，随后从塔顶跃下按 [Space] 开伞着陆！',
    stages: [
      { type: 'reach', label: '飞抵 B8 北主塔 105m 塔顶平台', targetPos: [780, 105.0, 20], radius: 14.0 },
      { type: 'eliminate', label: '消灭锚碇桥头黑帮首领与护卫', targetPos: [780, 19.5, -72], count: 3 },
      { type: 'parachute_land', label: '从百米高塔纵身跳下并开伞安全落地', targetPos: [780, 6.0, -180], radius: 38.0 }
    ]
  },
  {
    id: 'M5',
    chapter: '第五章：五星全城大突围',
    reward: 35000,
    desc: '全城特警拉响五星通缉警报！在满星特警与 SWAT 围剿中坚持 35 秒，然后冲进极速改装车行喷漆消星！',
    stages: [
      { type: 'survive_wanted', label: '在五星通缉围剿下生存 35 秒', targetPos: [0, 6.0, 0], duration: 35 },
      { type: 'reach', label: '冲入极速改装车行完成消星逃脱', targetPos: [-58, 6.0, -55], radius: 8.5 }
    ]
  }
];

const PROPERTIES_DATA = [
  { id: 'villa', name: '海景壹号双层私人别墅', price: 25000, rentPerMin: 900, buyable: true, tpPos: [-60, 6.0, 275], tpYaw: Math.PI * 0.5, desc: '自带无边泳池、一楼客厅、室内楼梯直通二楼海景卧室与衣帽间。' },
  { id: 'penthouse', name: '滨江云端顶层豪宅 (含停机坪)', price: 55000, rentPerMin: 2200, buyable: true, tpPos: [62, 6.0, -275], tpYaw: -Math.PI * 0.5, desc: '高速电梯直达 48m 全玻璃天际套房及 54m 私人屋顶停机坪！' },
  { id: 'chalet', name: '云谷悬崖观桥木屋庄园', price: 32000, rentPerMin: 1200, buyable: true, tpPos: [-756, 20.0, -104], tpYaw: -Math.PI * 0.5, desc: '坐落西北 20m 悬崖边缘，推门即见壁炉暖火与云谷大拱桥。' },
  { id: 'garage', name: '极速改装车行与私人车库', price: 18000, rentPerMin: 650, buyable: true, tpPos: [-58, 6.0, -39], tpYaw: 0, desc: '宽阔电动卷帘门直接驾车驶入，支持法拉利改色、氮气升级与消星。' },
  { id: 'armory', name: '武装国度战术枪店与室内靶场', price: 0, rentPerMin: 0, buyable: false, tpPos: [58, 6.0, -39], tpYaw: 0, desc: '购买太刀、霰弹枪、M4、8x狙击与 RPG，室内打靶赢美金！' },
  { id: 'museum', name: '桥境全景博物馆与海景咖啡厅', price: 0, rentPerMin: 0, buyable: false, tpPos: [0, 6.0, -32], tpYaw: 0, desc: '中心广场玻璃建筑，可入内小憩并一键开启十大桥梁 3D 环绕讲解。' }
];

// 7-Weapon Full Combat Arsenal (Owned Katana + Pistol at start!)
const WEAPONS_DATA = [
  { id: 'katana', slot: 1, name: '龙牙高频太刀', type: 'katana', damage: 110, range: 4.0, rate: 0.34, price: 0, ownedDefault: true, color: '#22d3ee' },
  { id: 'pistol', slot: 2, name: 'P226 战术手枪', type: 'pistol', damage: 45, range: 110, rate: 0.22, price: 0, ownedDefault: true, color: '#38bdf8' },
  { id: 'shotgun', slot: 3, name: '雷明顿 M870 霰弹枪', type: 'shotgun', damage: 28, range: 38, rate: 0.72, price: 2800, ownedDefault: false, color: '#fb923c' },
  { id: 'smg', slot: 4, name: 'MP5 微型冲锋枪', type: 'smg', damage: 26, range: 95, rate: 0.08, price: 3800, ownedDefault: false, color: '#34d399' },
  { id: 'rifle', slot: 5, name: 'M4A1 突击步枪', type: 'rifle', damage: 44, range: 170, rate: 0.10, price: 6500, ownedDefault: false, color: '#fbbf24' },
  { id: 'sniper', slot: 6, name: 'AWM 重型狙击 (8x镜)', type: 'sniper', damage: 180, range: 480, rate: 0.88, price: 11000, ownedDefault: false, color: '#a855f7' },
  { id: 'rpg', slot: 7, name: 'RPG-7 火箭筒', type: 'rpg', damage: 280, range: 340, rate: 1.35, price: 18000, ownedDefault: false, color: '#f43f5e' }
];

const OUTFITS_DATA = [
  { id: 'specops', name: '暗影特战全甲 (原色)', tint: 0xffffff },
  { id: 'crimson', name: '赤焰武士战术涂装', tint: 0xdc2626 },
  { id: 'cobalt', name: '蔚蓝海港特警涂装', tint: 0x0284c7 },
  { id: 'gold', name: '鎏金首席指挥涂装', tint: 0xf59e0b }
];

const BOUNTY_ZONES = [
  { id: 'BZ1', name: '南港集装箱码头武装据点', x: -345, y: 6.0, z: 595, reward: 4000, guards: 4 },
  { id: 'BZ2', name: '西北废弃采石场走私营地', x: -640, y: 6.0, z: -560, reward: 5000, guards: 5 },
  { id: 'BZ3', name: '北岸金融区废弃仓库', x: 520, y: 6.0, z: -610, reward: 4500, guards: 4 }
];

const RACE_GATES = [
  { x: -180, y: 7.2, z: -248, label: 'B1 起点门' },
  { x: -180, y: 12.0, z: -440, label: 'B1 清河T梁跨中' },
  { x: -180, y: 7.5, z: -690, label: '北岸高速弯道' },
  { x: 180, y: 15.0, z: -440, label: 'B2 镜湖箱梁跨中' },
  { x: 440, y: 15.0, z: -240, label: 'B9 独塔景观跨中' },
  { x: 780, y: 21.0, z: 120, label: 'B8 跨海悬索跨中' },
  { x: 180, y: 13.0, z: 440, label: 'B10 开启桥跨中' },
  { x: -180, y: 17.5, z: 440, label: 'B7 斜拉桥跨中' },
  { x: -780, y: 7.5, z: 480, label: '西南海岸直道' },
  { x: -780, y: 23.0, z: 0, label: 'B3 云谷峡谷拱顶' },
  { x: -440, y: 14.0, z: -240, label: 'B4 虹湾系杆拱' },
  { x: 0, y: 7.5, z: -180, label: '中心环岛冲刺终点' }
];

window.BridgeLore = {
  BRIDGE_LORE, STORY_MISSIONS, PROPERTIES_DATA, WEAPONS_DATA, OUTFITS_DATA, BOUNTY_ZONES, RACE_GATES
};
