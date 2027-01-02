// Auto-generated Instagram captions (Method 1) and Gemini prompts (Method 2)

import { SEASONAL_META } from './backgrounds.js?v=v17';
import { formatMonthDayJP, formatDateRangeJP, parseDateKey } from './holidays.js?v=v17';

function getHashtagsForEvent(eventName) {
  const name = (eventName || '').trim();
  if (name.includes('日本酒')) {
    return '#天文館 #天文館バー #1人飲み #日本酒 #地酒';
  }
  if (name.includes('ほろ酔い')) {
    return '#天文館 #天文館バー #1人飲み #ワイン #カクテル';
  }
  return '#天文館 #天文館バー #1人飲み #シャンパン #ワイン';
}

function isYearEndClosureLabel(label) {
  const txt = (label || '').trim();
  return /年末|年始|冬期|冬季|正月|大晦日|休業|休み/.test(txt);
}

function summarizeYearEndClosures(specialEntries) {
  const closures = specialEntries.filter((item) => isYearEndClosureLabel(item.label));
  if (closures.length === 0) return '';

  const dates = closures.map((c) => c.dateKey).sort();
  if (dates.length === 1) {
    return `${formatMonthDayJP(dates[0])}（${closures[0].label}）`;
  }

  // Check if dates are consecutive
  let consecutive = true;
  for (let i = 1; i < dates.length; i++) {
    const prev = parseDateKey(dates[i - 1]);
    const curr = parseDateKey(dates[i]);
    if (!prev || !curr) {
      consecutive = false;
      break;
    }
    const prevMs = Date.UTC(prev.year, prev.month - 1, prev.day);
    const currMs = Date.UTC(curr.year, curr.month - 1, curr.day);
    if (currMs - prevMs !== 86400000) {
      consecutive = false;
      break;
    }
  }

  if (consecutive) {
    return `${formatMonthDayJP(dates[0])}〜${formatMonthDayJP(dates[dates.length - 1])}`;
  }
  return dates.map((d) => formatMonthDayJP(d)).join('・');
}

export function generateCaptionTypeA(state, settings) {
  const month = Number(state.month) || 1;
  const meta = SEASONAL_META[month] || SEASONAL_META[1];

  const lines = [];
  lines.push(`${meta.emoji} ${month}月の営業日カレンダーです。`);
  lines.push('');

  // Collect events and special days sorted by day
  const eventEntries = Object.entries(state.events || {})
    .filter(([, label]) => Boolean(label && label.trim()))
    .map(([dateKey, label]) => ({ dateKey, label: label.trim(), kind: 'event' }));

  const specialEntries = Object.entries(state.specialDays || {})
    .filter(([, obj]) => Boolean(obj && obj.label && obj.label.trim()))
    .map(([dateKey, obj]) => ({ dateKey, label: obj.label.trim(), kind: 'special' }));

  const combined = [...eventEntries, ...specialEntries].sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  if (month === 12) {
    lines.push('今年も残すところあとわずかとなりました。');
    lines.push(`本年も${settings.storeNameJp}へ温かいご愛顧を賜り、心より感謝申し上げます。`);
    lines.push('');

    if (combined.length > 0) {
      lines.push('【12月の予定】');
      for (const item of combined) {
        lines.push(`・${formatMonthDayJP(item.dateKey)}：${item.label}`);
      }
      lines.push('');
    }

    const closureSummary = summarizeYearEndClosures(specialEntries);
    if (closureSummary) {
      lines.push(`誠に勝手ながら、年末年始は ${closureSummary} にお休みをいただきます。`);
      lines.push('お客さまにはご不便をおかけいたしますが、何卒よろしくお願い申し上げます。');
    } else {
      lines.push('年末年始の休業日程につきましては、決まり次第改めてご案内いたします。');
      lines.push('新年も変わらぬお引き立てを賜りますよう、よろしくお願い申し上げます。');
    }
    lines.push('');
    lines.push(`通常定休日は${settings.closedDaysText}、営業時間は${settings.hours}となっております。`);
    lines.push('');
    lines.push('一年の締めくくりに、美味しいお酒と心地よい音楽でほっと一息つきにいらしてください。');
    lines.push('皆さまのお越しを心よりお待ちしております。');
    return lines.join('\n');
  }

  lines.push(meta.seasonGreeting);
  lines.push('');

  if (combined.length > 0) {
    lines.push(`【${month}月の予定】`);
    for (const item of combined) {
      lines.push(`・${formatMonthDayJP(item.dateKey)}：${item.label}`);
    }
    lines.push('');
  }

  lines.push(`定休日は${settings.closedDaysText}、営業時間は${settings.hours}となっております。`);
  lines.push('');
  lines.push('皆さまのお越しを心よりお待ちしております。');

  return lines.join('\n');
}

export function generateCaptionTypeB(state, settings) {
  const eventDate = state.eventDate;
  const parsed = parseDateKey(eventDate);
  const month = parsed ? parsed.month : (new Date().getMonth() + 1);
  const meta = SEASONAL_META[month] || SEASONAL_META[1];
  const eventName = (state.eventName || 'イベント').trim();
  const formattedDate = eventDate ? formatMonthDayJP(eventDate) : '';

  const lines = [];
  lines.push(`${meta.emoji} こんばんは。`);
  lines.push('');
  lines.push(meta.eventSeasonGreeting);
  lines.push('');

  if (formattedDate) {
    lines.push(`${formattedDate}に「${eventName}」を開催いたしました。`);
  } else {
    lines.push(`先日「${eventName}」を開催いたしました。`);
  }
  lines.push('お越しくださった皆さま、楽しい時間を本当にありがとうございました。');
  lines.push('');

  if (state.memo && state.memo.trim()) {
    lines.push(state.memo.trim());
    lines.push('');
  }

  if (state.nextDate) {
    lines.push(`次回の${eventName}は${formatMonthDayJP(state.nextDate)}を予定しております。`);
    lines.push('');
  }

  lines.push(`${settings.storeNameJp}（${settings.hours}）にて、また皆さまにお会いできるのを楽しみにしております。`);
  lines.push('');
  lines.push(getHashtagsForEvent(eventName));

  return lines.join('\n');
}

export function generateCaptionTypeC(state, settings) {
  const title = (state.title || 'お知らせ').trim();
  const dateRange = formatDateRangeJP(state.startDate, state.endDate, 'monthDay');
  const resumeText = state.resumeDate ? formatMonthDayJP(state.resumeDate) : '';
  const body = (state.body || '').trim();

  const lines = [];
  lines.push('いつもご利用ありがとうございます。');
  lines.push(`${settings.storeNameJp}より${title}です。`);
  lines.push('');

  if (dateRange) {
    if (state.noticeKind === '臨時休業') {
      lines.push(`誠に勝手ながら、${dateRange}は臨時休業とさせていただきます。`);
    } else {
      lines.push(`対象日時は ${dateRange} となります。`);
    }
    lines.push('');
  }

  if (body && body !== '詳細は、下の文章をご覧ください') {
    lines.push(body);
    lines.push('');
  }

  if (resumeText) {
    lines.push(`なお、${resumeText} ${settings.hours}より通常通り営業いたします。`);
    lines.push('');
  }

  lines.push('お客さまにはご不便をおかけいたしますが、何卒ご理解のほど、よろしくお願いいたします。');

  return lines.join('\n');
}

function getHashtagsForDrink(drinkCategory) {
  const cat = (drinkCategory || '').trim();
  const map = {
    'ウイスキー': '#天文館 #天文館バー #1人飲み #ウイスキー #バー好きと繋がりたい',
    'ワイン': '#天文館 #天文館バー #1人飲み #ワイン #ワイン好きな人と繋がりたい',
    '日本酒': '#天文館 #天文館バー #1人飲み #日本酒 #日本酒好きな人と繋がりたい',
    'クラフトジン': '#天文館 #天文館バー #1人飲み #クラフトジン #ジン好きと繋がりたい',
    '焼酎': '#天文館 #天文館バー #1人飲み #焼酎 #鹿児島焼酎',
    'カクテル・その他': '#天文館 #天文館バー #1人飲み #カクテル #バー好きと繋がりたい'
  };
  return map[cat] || '#天文館 #天文館バー #1人飲み #お酒 #バー好きと繋がりたい';
}

export function generateCaptionTypeD(state, settings) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const meta = SEASONAL_META[month] || SEASONAL_META[1];
  const category = (state.drinkCategory || 'ウイスキー').trim();
  const drinkName = (state.drinkName || 'おすすめの一杯').trim();
  const breweryName = (state.breweryName || '').trim();
  const shortNote = (state.shortNote || '').trim();
  const memo = (state.memo || '').trim();

  const lines = [];
  lines.push('🥂 こんばんは。');
  lines.push('');
  lines.push(meta.eventSeasonGreeting);
  lines.push('');
  if (breweryName) {
    lines.push(`今夜のおすすめは、${breweryName}の${category}「${drinkName}」です。`);
  } else {
    lines.push(`今夜のおすすめは、${category}の「${drinkName}」です。`);
  }

  if (shortNote) {
    lines.push(`${shortNote}をお楽しみいただけます。`);
  }
  lines.push('');

  if (memo) {
    lines.push(memo);
    lines.push('');
  }

  lines.push(`今夜も${settings.storeNameJp}のカウンターでお待ちしております。`);
  lines.push('');
  lines.push(getHashtagsForDrink(category));

  return lines.join('\n');
}

export function generateCaptionTypeE(state, settings) {
  const artistName = (state.artistName || '').trim();
  const trackTitle = (state.trackTitle || '').trim();
  const mood = (state.mood || '').trim();
  const memo = (state.memo || '').trim();

  const lines = [];
  lines.push('🎵 こんばんは。');
  lines.push('');

  if (artistName && trackTitle) {
    lines.push(`今夜のBGMは、${artistName}の「${trackTitle}」をお届けしています。`);
  } else if (trackTitle) {
    lines.push(`今夜のBGMは、「${trackTitle}」をお届けしています。`);
  } else if (artistName) {
    lines.push(`今夜のBGMは、${artistName}の演奏をお届けしています。`);
  } else {
    lines.push('今夜も店内には心地よいジャズが流れています。');
  }
  lines.push('');

  if (mood) {
    lines.push(`${mood}の夜にぴったりの一曲です。`);
  }
  if (memo) {
    lines.push(memo);
  }
  if (mood || memo) {
    lines.push('');
  }

  lines.push(`心地よいジャズとお酒で、${settings.storeNameJp}にてゆったりとした夜をお過ごしください。`);
  lines.push('');
  lines.push('#天文館 #天文館バー #1人飲み #ジャズバー #ジャズのある暮らし');

  return lines.join('\n');
}

const GEMINI_VOLUME_GUIDES = {
  A: {
    targetChars: '200文字前後',
    expansionGuide: '季節の移ろいやお客さまの体調への気遣いを添え、各イベントや特別な日のちょっとした楽しみ方、カウンターでゆったり過ごせる雰囲気を丁寧に書いてください。'
  },
  B: {
    targetChars: '250〜300文字前後',
    expansionGuide: '当日の温かい雰囲気や笑顔あふれる様子、お酒や会話の心地よさ、次回への期待感などが情景として浮かぶように表現してください。'
  },
  C: {
    targetChars: '200文字前後',
    expansionGuide: '日頃のご愛顧への感謝、対象日程の分かりやすい案内、ご不便をおかけする丁寧なお詫びと、再開後に再びお迎えするのを楽しみにお待ちしている気持ちを丁寧に綴ってください。'
  },
  D: {
    targetChars: '270文字前後',
    expansionGuide: '酒蔵・銘柄の背景や香り・味わいのイメージ、おすすめの飲み方、カウンターでゆっくり楽しむ情景を豊かに描写してください。'
  },
  E: {
    targetChars: '250〜300文字前後',
    expansionGuide: '店内に響く音楽の心地よさや演奏の余韻、お酒との相性、バーで過ごす穏やかなひとときの情景が浮かぶように表現してください。'
  }
};

function buildVolumeRuleLines(type) {
  const guide = GEMINI_VOLUME_GUIDES[type] || GEMINI_VOLUME_GUIDES.C;
  return [
    '【文字数ルール（重要）】',
    `・ハッシュタグを除いた本文の目安：${guide.targetChars}`,
    '・本文は必ず指定の目安（200〜300文字程度）に収まるボリュームで書いてください。数行だけの簡素な文章にせず、常連のお客様に語りかけるような温かい接客トーンで丁寧に膨らませてください。',
    `・膨らませ方のポイント：${guide.expansionGuide}`
  ];
}

const GEMINI_OUTPUT_FORMAT_LINES = [
  '【出力形式の厳守】',
  '作成したInstagram投稿文（ハッシュタグがある場合はそれも含む）は、スマホでワンタップコピーできるように、必ず1つのマークダウン・コードブロック（```text 〜 ```）の中だけに入れて出力してください。コードブロックの前後には余計な解説や挨拶文を長く書かないでください。'
];

export function generateGeminiPrompt(type, state, settings) {
  const commonRules = [
    `あなたは鹿児島・天文館の落ち着いたバー「${settings.storeNameJp}（${settings.storeNameEn}）」のスタッフに代わって、Instagram投稿用の文章を作成するアシスタントです。`,
    '',
    '【お店のルール（必ず守ってください）】',
    '・全体はやさしく丁寧な「です・ます」調にする',
    '・文章の最後に署名（名前）は入れない',
    '・スマホで読みやすいように、1〜2文ごとに空行（1行あけ）を入れる',
    '・日付を書くときは「12月25日（金）」のような形式にする',
    `・店舗情報：住所 ${settings.address} / 営業時間 ${settings.hours} / 定休日 ${settings.closedDaysText} / 電話 ${settings.phone}`
  ];

  if (type === 'A') {
    const month = Number(state.month) || 1;
    const eventLines = Object.entries(state.events || {})
      .filter(([, v]) => v && v.trim())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, v]) => `  - ${formatMonthDayJP(d)}：${v.trim()}`);
    const specialLines = Object.entries(state.specialDays || {})
      .filter(([, v]) => v && v.label && v.label.trim())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, v]) => `  - ${formatMonthDayJP(d)}：${v.label.trim()}`);

    const structureLines = month === 12
      ? [
          '1. 「12月の営業日カレンダーです。」＋今年一年のご愛顧への丁寧な年末のご挨拶',
          '2. 12月のイベントや特別な予定をわかりやすく箇条書きで紹介',
          '3. 年末年始の休業日程（未設定の場合は「決まり次第ご案内」＋新年のご挨拶）を記載した丁寧な案内',
          '4. 営業時間・定休日の案内と「皆さまのお越しを心よりお待ちしております。」で温かく結ぶ'
        ]
      : [
          `1. 「${month}月の営業日カレンダーです。」＋季節の一文`,
          '2. イベントや特別な予定をわかりやすく箇条書きで紹介',
          '3. 「皆さまのお越しを心よりお待ちしております。」で温かく結ぶ'
        ];

    return [
      ...commonRules,
      '・季節の絵文字は冒頭付近に1個だけ使う',
      '・ハッシュタグ（#）は一切つけない',
      '',
      ...buildVolumeRuleLines('A'),
      '',
      '【作成してほしい投稿：月間営業カレンダー】',
      `・対象月：${state.year}年${month}月`,
      ...(eventLines.length ? ['・イベント予定：', ...eventLines] : ['・イベント予定：特になし']),
      ...(specialLines.length ? ['・特別な日（休業・貸切など）：', ...specialLines] : []),
      ...(state.bubbleText ? [`・画像に入れた一言（参考）：${state.bubbleText}`] : []),
      '',
      '【文章の構成】',
      ...structureLines,
      '',
      ...GEMINI_OUTPUT_FORMAT_LINES
    ].join('\n');
  }

  if (type === 'B') {
    const eventName = (state.eventName || 'イベント').trim();
    const hashtags = getHashtagsForEvent(eventName);
    return [
      ...commonRules,
      '・季節の絵文字は冒頭付近に1個だけ使う',
      `・ハッシュタグは末尾に次の5個だけをつける：${hashtags}`,
      '',
      ...buildVolumeRuleLines('B'),
      '',
      '【作成してほしい投稿：イベント報告】',
      `・開催日：${state.eventDate ? formatMonthDayJP(state.eventDate) : '未指定'}`,
      `・イベント名：${eventName}`,
      ...(state.memo && state.memo.trim() ? [`・当日のメモ／お酒の銘柄：${state.memo.trim()}`] : []),
      ...(state.nextDate ? [`・次回開催予定日：${formatMonthDayJP(state.nextDate)}`] : []),
      '',
      '【文章の構成】',
      '1. 「こんばんは。」＋季節の挨拶',
      '2. 当日の様子とご来店への感謝（メモの内容を自然に盛り込む）',
      ...(state.nextDate ? [`3. 「次回の${eventName}は${formatMonthDayJP(state.nextDate)}を予定しております。」`] : []),
      '4. 温かな結びの言葉＋最後に指定のハッシュタグ5個',
      '',
      ...GEMINI_OUTPUT_FORMAT_LINES
    ].join('\n');
  }

  if (type === 'D') {
    const category = (state.drinkCategory || 'ウイスキー').trim();
    const drinkName = (state.drinkName || 'おすすめの一杯').trim();
    const hashtags = getHashtagsForDrink(category);
    return [
      ...commonRules,
      '・季節やテーマに合う絵文字は冒頭付近に1個だけ使う',
      `・ハッシュタグは末尾に次の5個だけをつける：${hashtags}`,
      '',
      ...buildVolumeRuleLines('D'),
      '',
      '【作成してほしい投稿：お酒の銘柄紹介】',
      `・お酒の種類：${category}`,
      ...(state.breweryName && state.breweryName.trim() ? [`・酒造名（酒蔵・蒸留所など）：${state.breweryName.trim()}`] : []),
      `・銘柄名：${drinkName}`,
      ...(state.shortNote && state.shortNote.trim() ? [`・画像に入れた一言：${state.shortNote.trim()}`] : []),
      ...(state.memo && state.memo.trim() ? [`・味わいやおすすめポイントのメモ：${state.memo.trim()}`] : []),
      '',
      '【文章の構成】',
      '1. 「こんばんは。」＋季節や今夜の挨拶',
      '2. 銘柄のやさしい紹介と味わいの魅力（メモの内容を自然に盛り込む）',
      '3. 「今夜もカウンターでお待ちしております。」＋最後に指定のハッシュタグ5個',
      '',
      ...GEMINI_OUTPUT_FORMAT_LINES
    ].join('\n');
  }

  if (type === 'E') {
    const hashtags = '#天文館 #天文館バー #1人飲み #ジャズバー #ジャズのある暮らし';
    return [
      ...commonRules,
      '・音楽や夜に合う絵文字は冒頭付近に1個だけ使う',
      `・ハッシュタグは末尾に次の5個だけをつける：${hashtags}`,
      '',
      ...buildVolumeRuleLines('E'),
      '',
      '【作成してほしい投稿：ジャズ・音楽紹介】',
      `・アーティスト名：${(state.artistName || '').trim() || '未入力'}`,
      `・曲名またはアルバム名：${(state.trackTitle || '').trim() || '未入力'}`,
      ...(state.mood && state.mood.trim() ? [`・音楽の雰囲気：${state.mood.trim()}`] : []),
      ...(state.memo && state.memo.trim() ? [`・ひとことメモ・合いそうなお酒：${state.memo.trim()}`] : []),
      '',
      '【文章の構成】',
      '1. 「こんばんは。」＋今夜のBGM（アーティスト名・曲名）の紹介',
      '2. 音楽の雰囲気や合いそうなお酒のひとこと（メモの内容を自然に盛り込む）',
      '3. 「心地よいジャズとお酒で、ゆったりとした夜をお過ごしください。」＋最後に指定のハッシュタグ5個',
      '',
      ...GEMINI_OUTPUT_FORMAT_LINES
    ].join('\n');
  }

  // Type C
  const dateRange = formatDateRangeJP(state.startDate, state.endDate, 'monthDay');
  return [
    ...commonRules,
    '・絵文字は一切使わない（丁寧で落ち着いたお知らせにする）',
    '・ハッシュタグ（#）は一切つけない',
    '',
    ...buildVolumeRuleLines('C'),
    '',
    '【作成してほしい投稿：お知らせ・臨時休業】',
    `・種類：${state.noticeKind || 'お知らせ'}`,
    `・タイトル：${state.title || 'お知らせ'}`,
    ...(dateRange ? [`・対象日付：${dateRange}`] : []),
    ...(state.resumeDate ? [`・営業再開予定日：${formatMonthDayJP(state.resumeDate)}`] : []),
    ...(state.body && state.body.trim() ? [`・伝えたい内容：${state.body.trim()}`] : []),
    '',
    '【文章の構成】',
    '1. 「いつもご利用ありがとうございます。」',
    '2. 休業日や変更内容のわかりやすいお知らせ',
    '3. お客さまへの丁寧なお詫び',
    '4. 「ご理解のほど、よろしくお願いいたします。」',
    '',
    ...GEMINI_OUTPUT_FORMAT_LINES
  ].join('\n');
}
