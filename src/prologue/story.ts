export const sites = [
  { name: 'Corner flat · Level 7|七楼角头单位', lat: 1.34765, lng: 103.85053 },
  { name: 'Provision shop|杂货店', lat: 1.34862, lng: 103.85008 },
  { name: 'Pharmacy|药房', lat: 1.34965, lng: 103.84972 },
  { name: 'Bishan MRT|碧山地铁站', lat: 1.35099, lng: 103.84904 },
];

export const chapters = [
  'Three nights in Bishan|碧山的三个夜晚', 'Downstairs|楼下', 'Behind the shutter|铁闸之后',
  'Blood on your sleeve|袖口的血', 'The receipt|收据', 'The last message|最后的留言',
];

export const cast = [
  'Mei|小美', 'Mei|小美', 'You|你', 'You|你',
  'Uncle Rahim|拉欣叔', 'Uncle Rahim|拉欣叔', 'Dr Tan|陈医生', 'Dr Tan|陈医生',
];

export type Line = { portrait?: number; text: string; paper?: string; memory?: boolean };
const say = (portrait: number, text: string, memory = false): Line => ({ portrait, text, memory });
const scene = (text: string): Line => ({ text });
const note = (paper: string, text: string): Line => ({ paper, text });

export const actions = {
  search: 'Search · 10 min|搜索 · 10 分钟',
  take: 'Take bottled water + snacks|拿取瓶装水和零食',
  bag: 'Inventory|背包',
  drink: 'Drink bottled water|喝瓶装水',
  eat: 'Eat snacks|吃零食',
  pack: 'Pack spare water|带上备用水',
  light: 'Leave it here|留下备用水',
  target: 'Select destination|选择目的地',
  walk: 'Travel · 8 min|移动 · 8 分钟',
  wrench: 'Take pipe wrench|拿取管钳',
  equip: 'Equip pipe wrench|装备管钳',
  fight: 'Fight|战斗',
  flee: 'Flee through the side door|从侧门逃离',
  guard: 'Guarded|防守',
  attack: 'Aggressive|猛攻',
  rags: 'Take cloth rags × 2|拿取布条 × 2',
  craft: 'Crafting|制作',
  tear: 'Tear Dressings · 30 min|撕制敷料 · 30 分钟',
  body: 'Body|身体',
  treat: 'Left arm · Apply dressing|左臂 · 使用敷料',
  share: 'Here, take my water.|来，水给你。',
  help: 'Let me dress that cut. (+10 min)|我帮你包扎。（加 10 分钟）',
  leave: 'I have to find Mei.|我得去找小美。',
  receipt: 'Search · 10 min|搜索 · 10 分钟',
  rest: 'Catch your breath · 20 min|喘口气 · 20 分钟',
  rush: 'Keep moving|继续赶路',
  tunnels: 'Inspect tunnel exits|查看隧道出口',
  objectives: 'Objectives|目标',
  locate: 'Locate next known evacuation point|定位下一个已知撤离点',
  finish: 'Complete prologue|完成序章',
};
export type Action = keyof typeof actions;
type Beat = Line | { prompt: string; options: Action[] };
const task = (prompt: string, ...options: Action[]): Beat => ({ prompt, options });
const travel = [
  task('Select the next site inside the travel ring. The fog hides what lies beyond your sight.|选择移动圈内的下一站。视野之外的一切都藏在迷雾里。', 'target'),
  task('Check the destination before leaving. Walking costs time and energy.|确认目的地。步行消耗时间和精力。', 'walk'),
];

export function story(done: Action[]): Beat[][] {
  const did = (a: Action) => done.includes(a);
  return [
    [
      scene('Months since the outbreak. A car park, a furniture showroom, then this corner flat in Bishan. Three nights here already.|疫情暴发几个月了。我们从停车场搬到家具展厅，又躲进碧山这间角头单位。已经住了三晚。'),
      scene('The gate still locks. The corridor is quiet. A family we’ve never met smiles from a frame beside the TV.|铁门还能锁，走廊很安静。电视旁的相框里，陌生的一家人笑得很开心。'),
      say(2, 'Mei? … How long was I out?|小美？……我睡了多久？'),
      scene('Her pack is gone. Under the water bottle, a page torn from an exercise book.|她的背包不见了。水瓶下压着一页从练习簿撕下的纸。'),
      note('Exercise book|练习簿', 'Kor,\nYour fever came back last night. We’re out of medicine. I’ll try the shops by the interchange.\n\nDrink the water. Half a packet of biscuits in my small bag. Back before lunch!\n\n— Mei\nP.S. Stop sleeping on my pillow.|哥，\n你昨晚又发烧了。药吃完了，我去巴士转换站附近的店找找。\n\n记得喝水。小包里还有半包饼干。午饭前回来！\n\n小美\n还有，别再睡我的枕头了。'),
      say(2, 'Your pillow? We found it here. … Wait. My watch says 2:37. She’s late.|你的枕头？明明是在这里捡的。……等等。手表显示两点三十七分。她早该回来了。'),
      task('Your throat burns. Search the flat for supplies. Each search takes time.|嗓子干得发疼。搜索屋内的补给。每次搜索都需要时间。', 'search'),
      say(0, 'Kor! Two mattresses! And they’re dry!|哥！两张床垫！还是干的！', true),
      say(2, 'Wah. Luxury hotel already.|哇，都住上豪华酒店了。', true),
      say(1, 'Tonight can we both sleep at the same time?|今晚我们可以一起睡，不用轮班了吗？', true),
      scene('Rain taps against the windows. Her mattress is cold.|雨点敲着窗户。她的床垫已经凉了。'),
      task('Search results stay here until you take them.|搜索到的物品要拿取才会放进背包。', 'take'),
      task('Open your inventory. The bottle takes up two cells.|打开背包。水瓶占两格。', 'bag'),
      task('Select the bottle to restore hydration.|选择水瓶，补充水分。', 'drink'),
      task('Eat the biscuits and watch your food meter.|吃掉饼干，留意饱食度。', 'eat'),
      task('One more bottle by the gate. Extra supplies add weight but might help someone later.|门旁还有一瓶水。带上会增加负重，也许能帮到别人。', 'pack', 'light'),
    ],
    [
      say(2, 'She’d have taken the covered walkway past the provision shop. I’ll start there.|她应该会走有盖走道，经过杂货店。先去那里。'),
      ...travel,
      scene('A yellow umbrella lies under the bent shutter. Mei stitched that patch herself.|变形的铁闸下压着一把黄伞。补丁是小美亲手缝的。'),
      task('A pipe wrench lies beside the shutter. Something knocks inside.|铁闸边有一把管钳。里面传来敲击声。', 'wrench'),
      task('Open Inventory to ready a weapon.|打开背包，准备武器。', 'bag'),
      task('Equip the wrench before going inside.|进去之前先装备管钳。', 'equip'),
    ],
    [
      scene('The shutter slips. Metal slams into concrete. An infected staggers out from behind the shelves.|铁闸滑落，重重砸在地上。一个感染者从货架后踉跄走出。'),
      task('Noise attracts trouble. Fight or try to disengage. In a survival run, escape can fail.|噪声会招来危险。迎战或尝试脱身。正式生存中逃跑可能失败。', 'fight', 'flee'),
      ...(did('flee') ? [scene('You slip outside and slam the gate. A jagged edge opens your sleeve. Someone whispers from the next unit.|你冲出去关上铁门。尖角划破袖子。隔壁有人低声叫你。')] : [
        task('Each fighter attacks when their gauge fills. Choose a stance for your next swing.|行动条满时自动攻击。为下一击选择架势。', 'guard', 'attack'),
        scene(did('attack') ? 'Your heavy swing drops it. You scrape your arm on the shelf.|你一记重击将它打倒。手臂擦过货架。' : 'You block, then strike. It falls. A sharp shelf catches your arm.|你挡下攻击，随后出手。它倒下了。货架尖角划破手臂。'),
      ]),
      say(4, 'Who’s there? Don’t come any closer.|谁？别过来。'),
      say(2, 'Have you seen a young woman in a yellow raincoat?|你见过一个穿黄色雨衣的年轻女孩吗？'),
      say(5, 'The one looking for fever medicine? She gave me biscuits this morning. Wouldn’t take anything.|找退烧药那个啊？她早上给我饼干，什么都不肯收。'),
      say(2, '… That explains the half packet.|……难怪只剩半包。'),
      say(4, 'You’re her brother, ah? I told her the pharmacy was empty. She wanted to see for herself.|你就是她哥啊？我说药房早就空了，她还是要亲自去看看。'),
    ],
    [
      say(4, 'Aiyoh, your arm. There’s clean cloth in that cupboard.|哎哟，你的手臂。柜子里有干净的布。'),
      task('Gather supplies for dressings.|收集制作敷料的材料。', 'rags'),
      task('Open Crafting to see what you can make.|打开制作面板查看配方。', 'craft'),
      task('Two cloth rags make two improvised bandages.|两份布条可以做成两份简易绷带。', 'tear'),
      task('Wounds affect individual body parts. Inspect your injury.|伤势会影响各个部位。查看伤口。', 'body'),
      task('Stop the bleeding on your left arm.|给左臂止血。', 'treat'),
      say(4, 'Go ahead. I just need to rest a bit.|你先走。我休息一下就好。'),
      task('Rahim hides a cut under his sleeve.|拉欣叔用袖口遮着一道伤口。', ...(did('pack') ? ['share' as const] : []), 'help', 'leave'),
      say(did('leave') ? 4 : 5, did('leave') ? 'Take the back lane. Quieter there.|走后巷。那里安静点。' : 'Just like your sister. Thank you. Take the back lane, it’s quieter.|跟你妹妹一样。谢谢你。走后巷，那里安静点。'),
      ...travel,
    ],
    [
      task('Empty blister packs cover the pharmacy floor. Check the counter.|药房地上满是空药板。搜索柜台。', 'receipt'),
      note('Back of a receipt|收据背面', 'Kor, you really are very stubborn.\n\nNothing here. A woman came in for gauze. She says there’s a doctor at Bishan MRT. I’m going to ask him for medicine.\n\nPlease go back and rest. I know the way home.\n— Mei|哥，你真的很固执。\n\n这里什么都没了。有个来找纱布的阿姨说碧山地铁站有医生。我去找他拿药。\n\n快回去休息吧。我认得回去的路。\n小美'),
      say(2, 'Home. Three nights and she’s already calling it home.|回家。才三晚，她就叫那里家了。'),
      task('Take a breather for 15 energy or save time.|休息恢复 15 点精力，或抓紧赶路。', 'rest', 'rush'),
      ...travel,
    ],
    [
      scene('A red cross on cardboard. Behind a locked grille, a man is packing medical supplies.|纸板上画着红十字。铁门后，一个男人在收拾医疗用品。'),
      say(6, 'Hands where I can see them.|把手举起来。'),
      say(2, 'Please. My sister Mei came here for medicine. Yellow raincoat.|求你了。我妹妹小美来这里找药。穿黄雨衣的。'),
      say(7, 'You’re her brother. I found her some. Then a swarm broke through the north entrance.|你就是她哥哥。我帮她找到了药。后来尸群冲破了北入口。'),
      say(6, 'Six people took her south through the tunnels. I stayed with a patient who couldn’t walk. She left this with me in case you came.|六个人带她沿隧道往南走了。我留下照顾走不了的病人。她怕你来找她，托我把这个交给你。'),
      scene('Received Mei’s medicine. A folded medical form is wrapped around it.|获得小美找到的药。外面裹着一张折好的病历表。'),
      note('Medical form|病历表', 'Kor, I found it!\n\nI tried to get upstairs. We couldn’t get past them. Someone heard an evacuation broadcast. We’ll try the tunnels.\n\nI’m going to survive. You better survive too, okay?\n\nYou owe me chicken rice. Extra rice.\nPromise?\n— Mei|哥，我找到药了！\n\n我想上楼，可是冲不过去。有人听到了撤离广播。我们试试走隧道。\n\n我会活下去的。你也一定要活下去，好吗？\n\n你还欠我一顿鸡饭。加饭。\n说好了？\n小美'),
      say(3, 'Promise.|说好了。'),
      task('At an MRT station you can inspect connected tunnels.|在地铁站可以查看相连的隧道。', 'tunnels'),
      say(6, 'Braddell is the next stop south. They’re walking. There haven’t been trains for months.|往南下一站是布莱德。他们是走过去的。列车早就停了几个月了。'),
      scene('Dr Tan connects a battery to his radio. A fresh evacuation notice cuts through the static.|陈医生把电池接上收音机。杂音中响起新的撤离通知。'),
      task('Open Objectives to check the current evacuation operation.|打开目标，查看当前撤离行动。', 'objectives'),
      task('Practice notice · Braddell MRT · until 18:00. Locating a point moves the camera only.|演练通知 · 布莱德地铁站 · 18:00 截止。定位只会移动地图视角。', 'locate'),
      say(7, 'Reach the assembly point, report to the crew, then board before the window closes. Keep your supplies for the journey.|到集合点向工作人员报到，再在截止前登机。补给留着路上用。'),
      say(2, 'Braddell. Hold on, Mei.|布莱德。小美，等我。'),
      task('Prologue complete. Your survival run has its own survivor and evacuation point.|序章结束。正式生存有独立的角色和撤离点。', 'finish'),
    ],
  ];
}
