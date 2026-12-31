// Auto-generated Instagram captions (Method 1) and Gemini prompts (Method 2)

import { SEASONAL_META } from './backgrounds.js';
import { formatMonthDayJP, formatDateRangeJP, parseDateKey } from './holidays.js';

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

export function generateCaptionTypeA(state, settings) {
  const month = Number(state.month) || 1;
  const meta = SEASONAL_META[month] || SEASONAL_META[1];

  const lines = [];
  lines.push(`${meta.emoji} ${month}月の営業日カレンダーです。`);
  lines.push('');
  lines.push(meta.seasonGreeting);
  lines.push('');

  // Collect events and special days sorted by day
  const eventEntries = Object.entries(state.events || {})
    .filter(([, label]) => Boolean(label && label.trim()))
    .map(([dateKey, label]) => ({ dateKey, label: label.trim(), kind: 'event' }));

  const specialEntries = Object.entries(state.specialDays || {})
    .filter(([, obj]) => Boolean(obj && obj.label && obj.label.trim()))
    .map(([dateKey, obj]) => ({ dateKey, label: obj.label.trim(), kind: 'special' }));

  const combined = [...eventEntries, ...specialEntries].sort((a, b) => a.dateKey.localeCompare(b.dateKey));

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

    return [
      ...commonRules,
      '・季節の絵文字は冒頭付近に1個だけ使う',
      '・ハッシュタグ（#）は一切つけない',
      '',
      '【作成してほしい投稿：月間営業カレンダー】',
      `・対象月：${state.year}年${month}月`,
      ...(eventLines.length ? ['・イベント予定：', ...eventLines] : ['・イベント予定：特になし']),
      ...(specialLines.length ? ['・特別な日（休業・貸切など）：', ...specialLines] : []),
      ...(state.bubbleText ? [`・画像に入れた一言（参考）：${state.bubbleText}`] : []),
      '',
      '【文章の構成】',
      `1. 「${month}月の営業日カレンダーです。」＋季節の一文`,
      '2. イベントや特別な予定をわかりやすく箇条書きで紹介',
      '3. 「皆さまのお越しを心よりお待ちしております。」で温かく結ぶ',
      '',
      'そのままInstagramにコピーして使える文章だけを出力してください。'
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
      'そのままInstagramにコピーして使える文章だけを出力してください。'
    ].join('\n');
  }

  // Type C
  const dateRange = formatDateRangeJP(state.startDate, state.endDate, 'monthDay');
  return [
    ...commonRules,
    '・絵文字は一切使わない（丁寧で落ち着いたお知らせにする）',
    '・ハッシュタグ（#）は一切つけない',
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
    'そのままInstagramにコピーして使える文章だけを出力してください。'
  ].join('\n');
}
