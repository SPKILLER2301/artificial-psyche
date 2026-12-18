'use strict';

const byId = id => document.getElementById(id);
const input = byId('input');
const side = byId('side');
const voice = byId('voice');
const familiarity = { new: 'Mới quen', familiar: 'Đã quen', close: 'Thân thiết' };
const welcomeCopy = [...document.querySelectorAll('[data-tsundere]')].map(element => ({
  element, classic: element.dataset.prompt ?? element.textContent
}));
const mobile = matchMedia('(max-width:850px)');
const labels = {
  joy: 'Niềm vui', calm: 'Bình yên', curiosity: 'Tò mò',
  concern: 'Lo lắng', surprise: 'Bất ngờ', sadness: 'Buồn', anger: 'Tức giận',
  fear: 'Sợ hãi', disgust: 'Ghê tởm', affection: 'Quý mến', disappointment: 'Thất vọng',
  pride: 'Tự hào', guilt: 'Áy náy', embarrassment: 'Ngượng ngùng', relief: 'Nhẹ nhõm',
  excitement: 'Hào hứng', frustration: 'Bực bội'
};
const traits = {
  sensitivity: 'Nhạy cảm', curiosity: 'Tò mò', playfulness: 'Tinh nghịch',
  independence: 'Độc lập', directness: 'Thẳng thắn', expressiveness: 'Biểu cảm',
  questionFrequency: 'Tần suất hỏi', empathy: 'Đồng cảm'
};
let state;
let busy = false;
let runningTurn;
const stopButton = byId('stop');
stopButton.onclick = async () => {
  const turnId = runningTurn;
  if (!turnId) return;
  stopButton.disabled = true;
  try {
    const result = await fetch('/api/cancel', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({turnId})
    });
    if (!result.ok) throw Error();
    // Keep listening for the final event, which owns the saved/unsaved status.
  } catch {
    if (runningTurn === turnId) {
      byId('notice').textContent = 'Chưa xác nhận được yêu cầu dừng.';
      stopButton.disabled = false;
    }
  }
};

function showSide(open) {
  side.hidden = !open;
  byId('toggle').setAttribute('aria-expanded', String(open));
  const overlay = mobile.matches && open;
  byId('scrim').hidden = !overlay;
  document.querySelector('main').inert = overlay;
  document.querySelector('header').inert = overlay;
  if (overlay) byId('close').focus();
}
function closeSide() {
  showSide(false);
  byId('toggle').focus();
}
showSide(!mobile.matches);
mobile.addEventListener('change', () => showSide(!mobile.matches));
byId('toggle').onclick = () => showSide(side.hidden);
byId('close').onclick = byId('scrim').onclick = closeSide;
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !side.hidden && !byId('lab').open) closeSide();
});

function controls() {
  const locked = busy || !state;
  voice.disabled = locked;
  byId('submit').disabled = locked || !input.value.trim();
  byId('clear').disabled = locked || !state.messages.length;
  byId('add').disabled = locked;
  byId('playground').disabled = locked;
  byId('save').disabled = locked || !byId('memory').value.trim();
  byId('memory').readOnly = input.readOnly = busy;
  document.querySelectorAll('#memories button,.suggestions button,#suggestion button').forEach(button => {
    button.disabled = locked;
  });
}

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}
function renderMessages() {
  byId('welcome').hidden = state.messages.length !== 0;
  const messages = state.messages.map(({role, content}) => {
    const article = node('article');
    const assistant = role === 'assistant';
    article.className = assistant ? 'assistant' : 'user';
    article.setAttribute('aria-label', assistant ? 'Mây' : 'Bạn');
    if (assistant) article.append(node('strong', 'Mây'));
    article.append(node('p', content));
    return article;
  });
  byId('messages').replaceChildren(...messages);
}
function render() {
  voice.value = state.voice ?? 'classic';
  byId('familiarity').hidden = state.voice !== 'tsundere';
  byId('familiarity').textContent = familiarity[state.familiarity] ?? familiarity.new;
  for (const {element, classic} of welcomeCopy) {
    const copy = state.voice === 'tsundere' ? element.dataset.tsundere : classic;
    if (element.hasAttribute('data-prompt')) element.dataset.prompt = copy;
    else element.textContent = copy;
  }
  byId('model').textContent = byId('side-model').textContent = state.model;
  const methods = { rules: 'Quy tắc cục bộ', ollama: 'Ollama', systemone: 'Ollama · System One', jev: 'Jev' };
  byId('method').textContent = 'Mô phỏng cảm xúc · ' + methods[state.provider];
  byId('privacy').textContent = state.provider === 'jev'
    ? 'Jev gửi tin nhắn hiện tại tới TypeSafe.'
    : 'Trò chuyện trên thiết bị này';
  const levels = Object.entries(labels).sort(([a], [b]) => state.emotions[b] - state.emotions[a]);
  const meters = levels.map(([key, text]) => {
    const label = node('label', text);
    const meter = node('meter');
    meter.className = key;
    meter.value = state.emotions[key];
    label.append(node('span', Math.round(meter.value * 100) + '%'), meter);
    return label;
  });
  byId('levels').replaceChildren(...meters.slice(0, 4));
  byId('other-levels').replaceChildren(...meters.slice(4));
  renderPlan(byId('behavior'), state.plan);
  byId('memories').replaceChildren(...state.memories.map(({id, text}) => {
    const item = node('li', text);
    const remove = node('button', '×');
    remove.setAttribute('aria-label', 'Xóa ký ức ' + text);
    remove.onclick = () => {
      if (confirm('Xóa ký ức này?\n' + text)) request('forget', {id});
    };
    item.append(remove);
    return item;
  }));
  byId('suggested-text').textContent = state.suggestion || '';
  byId('suggestion').hidden = !state.suggestion;
  byId('notice').textContent = state.notice || '';
}
function scrollEnd() {
  const history = byId('history');
  history.scrollTop = history.scrollHeight;
}

async function request(action, data, pin = false) {
  if (busy) return;
  busy = true;
  controls();
  const chat = action === 'chat';
  const notes = !pin && (action === 'remember' || action === 'forget');
  const changingVoice = action === 'voice';
  const error = byId(changingVoice ? 'voice-error' : notes ? 'side-error' : 'error');
  byId('voice-error').textContent = byId('error').textContent = byId('side-error').textContent = '';
  byId('notice').textContent = '';
  if (chat) {
    byId('welcome').hidden = true;
    const pending = node('article');
    pending.className = 'user';
    pending.id = 'pending';
    pending.append(node('p', data.text));
    byId('messages').append(pending);
    input.value = '';
    byId('thinking').hidden = false;
    scrollEnd();
  }
  try {
    const response = await fetch('/api/' + action, data && {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    const streamed = chat && response.ok && response.headers.get('content-type')?.includes('application/x-ndjson');
    if (streamed) {
      runningTurn = data.turnId;
      stopButton.disabled = false;
      stopButton.hidden = false;
      byId('submit').hidden = true;
    }
    const result = streamed ? await readReply(response) : await response.json();
    if (!response.ok || result.error) {
      error.textContent = result.error || 'Có lỗi xảy ra. Bạn thử lại nhé.';
      return;
    }
    state = result;
    if (chat) input.value = '';
    if (pin) state.notice = 'Đã lưu vào ký ức.';
    if (action === 'remember' && !pin) {
      byId('memory').value = '';
      showEditor(false);
    }
    render();
    renderMessages();
  } catch {
    error.textContent = 'Không kết nối được với ứng dụng. Hãy kiểm tra máy chủ và tải lại trang.';
  } finally {
    runningTurn = undefined;
    stopButton.hidden = true;
    byId('submit').hidden = false;
    byId('partial')?.remove();
    if (chat && byId('pending')) {
      byId('pending').remove();
      input.value = data.text;
    }
    busy = false;
    byId('thinking').hidden = true;
    if (!state || !state.messages.length) byId('welcome').hidden = false;
    controls();
    if (changingVoice) {
      voice.value = state.voice ?? 'classic';
      if (!side.hidden && document.activeElement === document.body) voice.focus();
    }
    if (chat && !mobile.matches) input.focus();
    if (!notes && !changingVoice && state?.messages.length) scrollEnd();
  }
}

function showEditor(open) {
  byId('remember').hidden = !open;
  byId('add').setAttribute('aria-expanded', String(open));
  byId('add').setAttribute('aria-label', open ? 'Đóng trình soạn ký ức' : 'Thêm ký ức');
  byId('add').querySelector('use').setAttribute('href', open ? '#x' : '#plus');
  if (open) byId('memory').focus();
}
byId('pin').onclick = () => request('remember', {text: state.suggestion}, true);
byId('dismiss').onclick = () => {
  delete state.suggestion;
  byId('suggestion').hidden = true;
  byId('suggested-text').textContent = '';
  input.focus();
};
voice.onchange = () => request('voice', {voice: voice.value});
byId('add').onclick = () => showEditor(byId('remember').hidden);
byId('memory').oninput = input.oninput = controls;
byId('remember').onsubmit = event => {
  event.preventDefault();
  const text = byId('memory').value.trim();
  if (text) request('remember', {text});
};
byId('clear').onclick = () => {
  if (confirm('Xóa toàn bộ trò chuyện và đặt lại cảm xúc, tâm trạng, mức thân thiết và lựa chọn trêu đùa? Mây vẫn giữ cách xưng hô và ký ức bạn đã lưu.')) {
    request('clear', {});
  }
};
document.querySelectorAll('[data-prompt]').forEach(button => {
  button.onclick = () => {
    input.value = button.dataset.prompt;
    input.focus();
    controls();
  };
});
input.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!byId('submit').disabled) byId('chat').requestSubmit();
  }
};
byId('chat').onsubmit = event => {
  event.preventDefault();
  const text = input.value.trim();
  if (state && text) request('chat', {text, provider: state.provider, stream: true, turnId: crypto.randomUUID()});
};

async function readReply(response) {
  const part = node('article');
  part.id = 'partial';
  part.className = 'assistant';
  const body = node('p');
  part.append(node('strong', 'Mây'), body);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  try {
    while (true) {
      const {done, value = ''} = await reader.read();
      buffer += value;
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop();
      const history = byId('history');
      const nearEnd = history.scrollHeight - history.scrollTop - history.clientHeight < 80;
      for (const line of lines) {
        if (!line.trim()) continue;
        const item = JSON.parse(line);
        if (item.error) return item;
        if (item.state) return item.state;
        if (item.delta) {
          byId('thinking').hidden = true;
          if (!part.isConnected) byId('messages').append(part);
          body.append(item.delta);
        }
      }
      if (nearEnd) scrollEnd();
      if (done) return {error:'Kết nối bị ngắt khi Mây đang trả lời. Bạn thử lại nhé.'};
    }
  } finally {
    reader.releaseLock();
  }
}

const percent = n => Math.round(n * 100) + '%';
function renderPlan(container, plan) {
  container.hidden = !plan;
  container.replaceChildren();
  if (!plan) return;
  const heading = container.id === 'behavior' ? 'Dự định lượt trước' : 'Dự định của Mây';
  const mood = node('strong', heading + ' · ' + plan.mood);
  const primary = node('div', labels[plan.primary] + ' · ' + percent(plan.intensity)
    + (plan.secondary ? ' + ' + labels[plan.secondary] : ''));
  const strategy = node('div', plan.action + (plan.action === 'Hỏi một chi tiết' ? ''
    : plan.ask ? ' · Hỏi thêm' : ' · Không hỏi thêm'));
  container.append(mood);
  if (plan.intensity > 0) container.append(primary);
  container.append(strategy);
  if (plan.psyche) {
    const {mood, motivation, relationship, behavior} = plan.psyche;
    const feeling = mood.valence > 0.16 ? 'vui' : mood.valence < -0.16 ? 'trầm' : 'cân bằng';
    const energy = mood.energy > 0.55 ? 'sôi nổi' : mood.energy < 0.45 ? 'lắng dịu' : 'vừa phải';
    container.append(node('div', 'Giọng ' + behavior.tone + ' · ' + behavior.length));
    const detail = node('details');
    detail.append(node('summary', 'Tâm trạng và động cơ mô phỏng'));
    detail.append(node('p', 'Tâm trạng nền ' + feeling + ' · Năng lượng ' + energy));
    const names = {care:'Quan tâm', explore:'Khám phá', tease:'Trêu đùa', speakUp:'Nêu chính kiến',
      connect:'Gợi chuyện', giveSpace:'Giữ khoảng lặng'};
    for (const [key, score] of Object.entries(motivation).sort((a,b) => b[1] - a[1])) {
      const line = node('div', names[key]);
      line.append(node('span', percent(score)));
      detail.append(line);
    }
    detail.append(node('p', 'Mức tin cậy ' + percent(relationship.trust) + ' · Thoải mái ' + percent(relationship.comfort)));
    container.append(detail);
    return;
  }
  const impulses = node('details');
  impulses.append(node('summary', 'Xu hướng phản ứng'));
  for (const [name, score] of Object.entries(plan.impulses).sort((a, b) => b[1] - a[1])) {
    const line = node('div', name);
    line.append(node('span', percent(score)));
    impulses.append(line);
  }
  container.append(impulses);
}

const lab = byId('lab');
const sample = byId('sample');
const presets = [...document.querySelectorAll('[data-preset]')];
const mainKeys = presets.map(button => button.dataset.preset);
const allKeys = Object.keys(labels);
const traitKeys = Object.keys(traits);
const slider = (type, key) => byId(type + '-' + key);

function addRanges(target, keys, type, names) {
  for (const key of keys) {
    const label = node('label');
    const range = node('input');
    const value = node('span');
    range.id = type + '-' + key;
    range.type = 'range';
    range.min = '0';
    range.max = '1';
    range.step = '0.01';
    range.className = key;
    label.htmlFor = range.id;
    label.textContent = names[key];
    range.oninput = () => {
      value.textContent = percent(range.valueAsNumber);
      range.setAttribute('aria-valuetext', value.textContent);
    };
    byId(target).append(label, range, value);
  }
}
addRanges('main-sliders', mainKeys, 'emotion', labels);
addRanges('more-sliders', allKeys.filter(key => !mainKeys.includes(key)), 'emotion', labels);
addRanges('traits', traitKeys, 'trait', traits);

function clearTrial() {
  byId('answers').hidden = true;
  byId('trial-help').hidden = false;
  for (const id of ['baseline', 'variant', 'trial-plan', 'trial-error', 'trial-status']) {
    byId(id).replaceChildren();
  }
  byId('compare').disabled = busy || !sample.value.trim();
}
function applyValues(type, keys, values) {
  for (const key of keys) {
    const range = slider(type, key);
    range.value = values[key] ?? 0;
    range.oninput();
  }
}
function rangeValues(type, keys) {
  return Object.fromEntries(keys.map(key => [key, slider(type, key).valueAsNumber]));
}
function selectPreset(key) {
  for (const button of presets) {
    button.setAttribute('aria-pressed', String(button.dataset.preset === key));
  }
}
function resetTrial() {
  clearTrial();
  selectPreset('');
  applyValues('emotion', allKeys, state.emotions);
  applyValues('trait', traitKeys, state.personality);
}
for (const button of presets) {
  button.onclick = () => {
    clearTrial();
    selectPreset(button.dataset.preset);
    applyValues('emotion', allKeys, {[button.dataset.preset]: 0.95});
  };
}
byId('reset-trial').onclick = resetTrial;
byId('playground').onclick = () => {
  sample.value = state.voice === 'tsundere' ? 'Anh về rồi.' : sample.defaultValue;
  lab.querySelectorAll('details').forEach(details => details.open = false);
  resetTrial();
  lab.showModal();
  lab.scrollTop = 0;
};
byId('close-lab').onclick = () => lab.close();
byId('trial').oninput = event => {
  if (event.target.id.startsWith('emotion-')) selectPreset('');
  clearTrial();
};
sample.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!byId('compare').disabled) byId('trial').requestSubmit();
  }
};

byId('trial').onsubmit = async event => {
  event.preventDefault();
  if (busy || !sample.value.trim()) return;
  clearTrial();
  const data = {
    text: sample.value.trim(),
    emotions: rangeValues('emotion', allKeys),
    personality: rangeValues('trait', traitKeys)
  };
  busy = true;
  controls();
  const fields = [...byId('trial').elements];
  fields.forEach(field => field.disabled = true);
  byId('lab-wait').hidden = false;
  byId('trial-help').hidden = true;
  byId('trial-status').textContent = 'Mây đang viết hai câu trả lời…';
  byId('result').scrollIntoView({block:'nearest'});
  try {
    const response = await fetch('/api/compare', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!lab.open) return;
    if (!response.ok) {
      byId('trial-error').textContent = result.error || 'Chưa thể so sánh. Hãy thử lại.';
      return;
    }
    byId('baseline').textContent = result.baseline;
    byId('variant').textContent = result.variant;
    renderPlan(byId('trial-plan'), result.plan);
    byId('answers').hidden = false;
    byId('answers').focus({preventScroll:true});
    byId('answers').scrollIntoView({block:'nearest'});
  } catch {
    byId('trial-error').textContent = 'Không thể so sánh. Hãy kiểm tra kết nối với ứng dụng.';
  } finally {
    byId('lab-wait').hidden = true;
    byId('trial-status').textContent = '';
    fields.forEach(field => field.disabled = false);
    busy = false;
    controls();
  }
};

request('state');
