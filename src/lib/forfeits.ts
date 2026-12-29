import type { Lang } from "./i18n";
import type { ForfeitPrefs } from "./types";

export const FORFEIT_KINDS = ["fun", "dare", "home", "food", "team"] as const;
export type ForfeitKind = (typeof FORFEIT_KINDS)[number];

/** Ready-made forfeits, worded so they suit anyone. "team" ones need more than one loser. */
const READY: Record<ForfeitKind, [id: string, en: string, ar: string][]> = {
  fun: [
    ["song", "Sing a song", "أغنية قدام الكل"],
    ["joke", "Tell a joke", "نكتة تضحّك الكل"],
    ["dance", "Dance for 30 seconds", "رقصة نص دقيقة"],
    ["animal", "Act like an animal", "تقليد حيوان"],
    ["poem", "A poem for the winner", "قصيدة للفايز"],
    ["accent", "Talk in a funny accent", "سوالف بلهجة ثانية"],
    ["news", "Read the score like the news", "النتيجة بصوت مذيع"],
    ["whisper", "Whisper for 10 minutes", "همس 10 دقايق"],
    ["robot", "Walk like a robot", "مشية روبوت"],
    ["cartoon", "Do a cartoon voice", "صوت كرتون"],
    ["story", "Tell an embarrassing story", "موقف محرج"],
    ["twister", "A tongue twister, 5 times", "خميس الحبيس 5 مرات"],
    ["mime", "No talking for 5 minutes", "سكوت 5 دقايق"],
    ["face", "Hold a funny face for a photo", "صورة بويه مضحك"],
  ],
  dare: [
    ["squats", "10 squats", "10 سكوات"],
    ["balance", "Stand on one leg for a minute", "وقفة على ريل وحدة"],
    ["left", "Use only your left hand", "كل شي باليد اليسار"],
    ["floor", "Sit on the floor next game", "القعدة على الأرض"],
    ["praise", "Praise the winner for a minute", "مدح الفايز دقيقة"],
    ["butler", "Serve the winner for an hour", "خدمة الفايز ساعة"],
    ["title", "Call the winner “Champ” all night", "مناداة الفايز «يا بطل»"],
    ["photo", "The winner picks your profile photo", "الفايز يختار صورتك"],
    ["phone", "No phone until the next game", "بدون تلفون لين اللعبة الياية"],
    ["hat", "Wear something silly", "لبس شي مضحك"],
    ["lemon", "Eat a slice of lemon", "قطعة ليمون"],
    ["shuffle", "Shuffle the cards all night", "خلط الورق طول الليل"],
  ],
  home: [
    ["tea", "Make the tea", "الجاي"],
    ["coffee", "Make the coffee", "القهوة"],
    ["dishes", "Wash the dishes", "غسل المواعين"],
    ["tidy", "Tidy up after the game", "ترتيب المكان"],
    ["table", "Set the table", "تجهيز السفرة"],
    ["trash", "Take out the rubbish", "رمي الزبالة"],
    ["pour", "Pour drinks for everyone", "صب المشروبات للكل"],
    ["cushions", "Fix the cushions", "ترتيب المساند"],
    ["pack", "Put the game away", "لم اللعبة"],
    ["charger", "Fetch everyone's chargers", "جيب الشواحن للكل"],
  ],
  food: [
    ["dinner", "Buy dinner", "العشا"],
    ["dessert", "Buy dessert", "الحلو"],
    ["icecream", "Ice cream for everyone", "آيس كريم للكل"],
    ["karak", "Karak for everyone", "كرك للكل"],
    ["snacks", "Bring the snacks next time", "النقصة المرة الياية"],
    ["breakfast", "Breakfast is on you", "الريوق"],
    ["juice", "Juice for the winner", "عصير للفايز"],
    ["popcorn", "Make popcorn", "فشار"],
    ["cook", "Cook something for the group", "طبخة للربع"],
    ["last", "Eat last", "آخر واحد ياكل"],
  ],
  team: [
    ["t_song", "Sing a song together", "أغنية جماعية"],
    ["t_dance", "Do a group dance", "رقصة جماعية"],
    ["t_arda", "A short ardha", "عرضة قصيرة"],
    ["t_cheer", "Cheer for the winning team", "تشجيع الفريق الفايز"],
    ["t_dinner", "Split the dinner bill", "قطّية العشا على الفريق"],
    ["t_clean", "Clean up together", "الفريق ينظف المكان"],
    ["t_play", "Act out a film scene", "مشهد من فيلم"],
    ["t_statue", "Freeze like statues for a minute", "تماثيل دقيقة"],
    ["t_host", "Host the next game night", "العزيمة الياية عندكم"],
    ["t_photo", "Pose under the winners in a photo", "صورة تحت الفايزين"],
    ["t_serve", "Serve the winning team", "ضيافة الفريق الفايز"],
    ["t_chant", "Make up a chant for the winners", "شيلة للفايزين"],
  ],
};

export interface Forfeit {
  /** Ready-made ones have an id; people's own are "my:" and the text. */
  id: string;
  text: string;
  kind: ForfeitKind | "mine";
  on: boolean;
}
export const MAX_FORFEITS = 100;
export const NO_FORFEITS: ForfeitPrefs = { mine: [], off: [] };
export const myForfeit = (text: string) => `my:${text}`;

export function forfeits(prefs: ForfeitPrefs, lang: Lang): Forfeit[] {
  const off = new Set(prefs.off);
  return [
    ...prefs.mine.map((text) => ({ id: myForfeit(text), text, kind: "mine" as const, on: !off.has(myForfeit(text)) })),
    ...FORFEIT_KINDS.flatMap((kind) => READY[kind].map(([id, en, ar]) => ({ id, text: lang === "ar" ? ar : en, kind, on: !off.has(id) }))),
  ];
}

/** What this loser can get: team forfeits only for a team or several losers. */
export const forfeitsFor = (list: Forfeit[], team: boolean) => list.filter((f) => f.on && (team || f.kind !== "team"));

/** A few of them for the wheel, so the words stay readable. */
export function draw(list: Forfeit[], count = 10): Forfeit[] {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
