import { createAvatar } from './avatar.js';

const byId = id => document.getElementById(id);
const input = byId('input');
const side = byId('side');
const avatar=createAvatar();
const voice = byId('voice');
const network = byId('network');
network.value='ask';
const gameSource=byId('game-source');
gameSource.value='both';
function describeNetwork() {
  byId('network-help').textContent = {
    ask:'Mây sẽ cho bạn xem từ khóa trước khi tìm.',
    auto:'Trong tab này, Mây có thể tự gửi từ khóa công khai đến Wikipedia hoặc xem game mới ở nguồn đã chọn bên dưới. Chủ đề lạ vẫn cần bạn duyệt. Nguồn có thể thấy IP.',
    off:'Mây chỉ dùng model và các nguồn bạn đã lưu. Cài đặt Jev vẫn giữ nguyên.'
  }[network.value];
  if (state && state.provider!=='jev') byId('privacy').textContent = network.value==='auto' ? 'Đã bật tự tra cứu' : 'Trò chuyện trên thiết bị này';
}
network.onchange=()=>{describeNetwork();renderMessages();controls();};
const flirt = byId('flirt');
let consent;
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
  questionFrequency: 'Tần suất hỏi', empathy: 'Đồng cảm',
  pride: 'Tự trọng', shyness: 'Ngượng ngùng', stubbornness: 'Bướng bỉnh',
  sarcasm: 'Châm chọc', honesty: 'Thẳng thật', restraint: 'Kiềm chế',
  initiative: 'Chủ động', agreeableness: 'Dễ đồng thuận', confidence: 'Tự tin'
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
  avatar.sync();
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
  if (event.key === 'Escape' && !side.hidden && !byId('lab').open && !byId('wiki').open && !byId('preview').open && !byId('dataset').open) closeSide();
});

for (const tab of side.querySelectorAll('.tabs button')) tab.onclick = () => {
  side.dataset.tab = tab.dataset.show;
  for (const other of side.querySelectorAll('.tabs button')) other.setAttribute('aria-pressed', String(other === tab));
  side.scrollTop = 0;
  avatar.sync();
};

let checking=false;
async function health() {
  if (checking || document.hidden) return;
  checking=true;
  const retry=byId('retry');
  retry.disabled=true;
  let ok = false, message = 'Không liên lạc được với ứng dụng.';
  try {
    const response=await fetch('/api/health',{signal:AbortSignal.timeout(18000)});
    if (response.ok) ({ok,message}=await response.json());
  } catch { /* keep the retry control available */ }
  checking=false;
  retry.disabled=false;
  const model = byId('model');
  model.classList.toggle('off', !ok);
  model.title = ok ? 'Model đã sẵn sàng' : message;
  retry.hidden = ok;
  retry.title = message;
  retry.setAttribute('aria-label',message+' Thử lại');
  model.setAttribute('aria-label',model.title);
}
byId('retry').onclick = health;
health();
setInterval(health, 30000);
document.addEventListener('visibilitychange',health);

function controls() {
  const locked = busy || !state;
  gameSource.disabled=locked || network.value==='off';
  network.disabled = voice.disabled = flirt.disabled = byId('lookup').disabled = locked;
  if (!locked) flirt.checked = !!consent;
  byId('submit').disabled = locked || !input.value.trim();
  byId('clear').disabled = locked || !state.messages.length;
  byId('add').disabled = byId('automatic').disabled = locked;
  byId('playground').disabled = locked;
  byId('save').disabled = locked || !byId('memory').value.trim();
  byId('memory').readOnly = input.readOnly = busy;
  document.querySelectorAll('#messages button,#references button,#memories button,#entries button,.suggestions button,#suggestion button').forEach(button => {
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
  const messages = state.messages.map(({role, content, evidence, reference, suggestion},index) => {
    const {key:reviewKey,rating}=state.reviews?.[Math.floor(index/2)] || {};
    const article = node('article');
    const assistant = role === 'assistant';
    article.className = assistant ? 'assistant' : 'user';
    article.setAttribute('aria-label', assistant ? 'Mây' : 'Bạn');
    if (assistant) article.append(node('strong', 'Mây'));
    article.append(node('p', content));
    if (evidence?.articles.length) article.append(sourceList(evidence));
    if (reference) {
      const source=node('small','Tài liệu trên máy · ');
      const link=node('a',reference.label);
      link.href=reference.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      source.append(link);
      article.append(source);
    }
    if (suggestion && network.value!=='off') {
      const offer=node('button','Tra thêm về '+suggestion.query);
      offer.className='offer';
      offer.onclick=()=>{
        if (!input.value.trim()) input.value='Em tra giúp anh về '+suggestion.query;
        input.focus();
        controls();
      };
      article.append(offer);
    }
    if (assistant && reviewKey) {
      const box=node('details');
      box.className='rating';
      box.dataset.turn=reviewKey;
      const options={natural:'Tự nhiên',off_topic:'Lạc đề',repeated:'Lặp ý',invented:'Bịa chi tiết'};
      box.append(node('summary',options[rating] || 'Đánh giá câu này'));
      const row=node('div');
      for (const [key,label] of Object.entries(options)) {
        const button=node('button',label);
        button.type='button';
        button.dataset.value=key;
        button.setAttribute('aria-pressed',String(rating===key));
        button.onclick=()=>request('rate',{key:reviewKey,rating:button.getAttribute('aria-pressed')==='true'?null:key});
        row.append(button);
      }
      const edit=node('button','Viết lại câu trả lời');
      edit.onclick=()=>openDataset({key:reviewKey,revision:null,prompt:state.messages[index-1].content,rejected:content,chosen:''});
      row.append(edit);
      box.append(row,node('small','Chỉ lưu trên máy. Chọn lại để bỏ đánh giá.'));
      article.append(box);
    }
    return article;
  });
  byId('messages').replaceChildren(...messages);
}
const kinds = {semantic:'Dữ kiện', episodic:'Sự kiện', emotional:'Cảm xúc', relationship:'Cách trò chuyện', self:'Lời Mây'};
const effects = {less:'Ít hỏi thêm', more:'Chủ động hỏi', play:'Dễ trêu hơn', serious:'Ngừng trêu'};
function memoryRow(m, library) {
  const item = node('li');
  const copy = node('div');
  if (library) {
    const date = new Date(m.touched).toLocaleDateString('vi-VN');
    copy.append(node('strong', kinds[m.kind] + ' · ' + date));
  }
  copy.append(node('div',m.text));
  if (library) {
    const meta = node('details');
    const mode = m.dormant ? 'Đã lắng xuống' : m.auto ? 'Tự lưu' : 'Đã duyệt';
    meta.append(node('summary',mode + ' · ' + m.mentions + ' lần'));
    meta.append(node('small',(m.source === 'assistant' ? 'Từ lời Mây' : 'Từ tin của bạn')
      + ' · Mức quan trọng ' + percent(m.importance) + ' · Cảm xúc ' + percent(m.impact)
      + ' · Độ tin cậy ước tính ' + percent(m.confidence)));
    if (m.dormant) meta.append(node('p','Mây đã ngừng gợi lại mục này. Bạn vẫn có thể xem, sửa hoặc xóa.'));
    copy.append(meta);
  }
  const buttons = node('div');
  const edit = node('button','Sửa');
  edit.setAttribute('aria-label','Sửa ký ức ' + m.text);
  edit.onclick = () => {
    const text = prompt('Sửa nội dung ký ức (tối đa 160 ký tự)',m.text)?.trim();
    if (text && text!==m.text) request('edit',{id:m.id,library,text});
  };
  const remove = node('button','×');
  remove.setAttribute('aria-label','Xóa ký ức ' + m.text);
  remove.onclick = () => {
    if (confirm('Xóa ký ức này? Tin gốc vẫn còn trong lịch sử.\n' + m.text)) request('forget',{id:m.id,library});
  };
  buttons.append(edit,remove);
  item.append(copy,buttons);
  return item;
}
function renderEntries() {
  if (!state) return;
  const q = byId('search').value.normalize('NFC').toLowerCase().trim();
  byId('entry-count').textContent = state.experiences.length + '/' + state.capacity;
  byId('search').hidden = !state.experiences.length;
  const entries = state.experiences.filter(m=>(kinds[m.kind]+' '+m.text).normalize('NFC').toLowerCase().includes(q));
  byId('entries').replaceChildren(...entries.map(m=>memoryRow(m,true)));
  if (!entries.length) byId('entries').append(node('small',state.experiences.length ? 'Không có kết quả.' : 'Chưa lưu trải nghiệm nào.'));
}
byId('search').oninput = () => { renderEntries(); controls(); };
byId('automatic').onchange = () => request('automatic',{enabled:byId('automatic').checked});

function render() {
  voice.value = state.voice ?? 'classic';
  byId('flirt-option').hidden = state.voice !== 'tsundere';
  if (state.voice !== 'tsundere') consent = undefined;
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
  describeNetwork();
  byId('library').querySelector('summary').textContent='Thư viện nguồn · '+state.references.length+'/32';
  byId('references').replaceChildren(...state.references.map(a=>referenceRow(a,true)));
  if (!state.references.length) byId('references').append(node('small','Mở nguồn dưới câu trả lời để lưu bài từ Wikipedia.'));
  // Keep the four core meters in place even as other emotions cross 20%.
  const main = ['calm', 'joy', 'curiosity', 'concern'];
  const extra = Object.keys(labels).filter(key=>!main.includes(key));
  const shown = [...main,...extra.filter(key=>state.emotions[key]>=.2)];
  const count = shown.length;
  const levels = [...shown,...extra.filter(key=>!shown.includes(key))].map(key=>[key,labels[key]]);
  byId('all-levels').hidden = count===levels.length;
  const meters = levels.map(([key, text]) => {
    const label = node('label', text);
    const meter = node('meter');
    meter.className = key;
    meter.value = state.emotions[key];
    label.append(node('span', Math.round(meter.value * 100) + '%'), meter);
    return label;
  });
  byId('levels').replaceChildren(...meters.slice(0, count));
  byId('other-levels').replaceChildren(...meters.slice(count));
  renderPlan(byId('behavior'), state.plan);
  byId('pin-count').textContent = 'Đã ghim ' + state.memories.length + '/8 · Dùng trong mọi lượt';
  byId('memories').replaceChildren(...state.memories.map(m=>memoryRow(m,false)));
  byId('automatic').checked = state.automatic;
  byId('auto-help').textContent = state.automatic
    ? 'Chỉ tự lưu một số sở thích, tên thú cưng, cột mốc và góp ý. Các gợi ý khác vẫn cần bạn duyệt.'
    : 'Mây sẽ hỏi trước khi lưu. Sửa hoặc xóa góp ý để thay đổi cách Mây trò chuyện.';
  byId('retrieval').textContent = (state.embedding ? 'Tìm theo nghĩa · ' + state.embedding : 'Tìm theo từ khóa')
    + (state.extractor ? ' · Phân loại thêm bằng model chat' : '');
  const learned = Object.values(state.learned).map(m=>effects[m.effect]);
  byId('learned').hidden = !learned.length;
  byId('learned').textContent = 'Đang áp dụng · ' + learned.join(' · ');
  renderEntries();
  byId('proposed-kind').textContent = 'Lưu vào sổ? · ' + (kinds[state.suggestionKind] || '');
  byId('suggested-text').textContent = state.suggestion || '';
  byId('suggestion').hidden = !state.suggestion;
  byId('notice').textContent = state.notice || '';
}
function scrollEnd() {
  const history = byId('history');
  history.scrollTop = history.scrollHeight;
}

async function request(action, data) {
  if (busy) return;
  busy = true;
  controls();
  const chat = action === 'chat';
  const notes = ['remember','forget','edit','automatic'].includes(action);
  const changingVoice = action === 'voice' || action === 'flirt';
  if (changingVoice || action==='clear') consent = undefined;
  const error = byId(changingVoice ? 'voice-error' : notes ? 'side-error' : 'error');
  byId('voice-error').textContent = byId('error').textContent = byId('side-error').textContent = '';
  byId('notice').textContent = '';
  if (chat) {
    avatar.thinking();
    byId('welcome').hidden = true;
    const pending = node('article');
    pending.className = 'user';
    pending.id = 'pending';
    pending.append(node('p', data.text));
    byId('messages').append(pending);
    input.value = '';
    byId('thinking').textContent = 'Mây đang trả lời…';
    byId('thinking').hidden = false;
    scrollEnd();
  }
  try {
    const response = await fetch('/api/' + action, data && {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    if (chat && response.headers.get('X-Flirt-Active')!=='true') consent = undefined;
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
    if (action==='rate') {
      const review=state.reviews.find(r=>r?.key===data.key);
      const box=document.querySelector('.rating[data-turn="'+data.key+'"]');
      if (review && box) {
        review.rating=result.rating;
        const title=box.querySelector('summary');
        title.textContent='Đánh giá câu này';
        for (const button of box.querySelectorAll('button')) {
          const selected=button.dataset.value===result.rating;
          button.setAttribute('aria-pressed',String(selected));
          if (selected) title.textContent=button.textContent;
        }
        box.open=false;
        title.focus({preventScroll:true});
      }
      return;
    }
    if (chat && result.preview) {
      previewSearch(result.preview,data);
      return;
    }
    if (action==='flirt') {
      consent = result.consent;
      return;
    }
    state = result;
    if (chat || action==='state' || action==='clear') avatar.show(state.plan?.expression?.outward,chat);
    if (chat) input.value = '';
    if (action==='bookmark') state.notice=data.remove?'Đã bỏ nguồn khỏi thư viện.':'Đã lưu trích đoạn vào thư viện.';
    if (action === 'learn') state.notice = 'Đã lưu vào sổ trải nghiệm.';
    if (action === 'remember') {
      byId('memory').value = '';
      showEditor(false);
    }
    render();
    renderMessages();
  } catch {
    if (chat) consent = undefined;
    error.textContent = 'Không kết nối được với ứng dụng. Hãy kiểm tra máy chủ và tải lại trang.';
  } finally {
    runningTurn = undefined;
    stopButton.hidden = true;
    byId('submit').hidden = false;
    byId('partial')?.remove();
    if (chat && byId('pending')) {
      avatar.idle();
      byId('pending').remove();
      input.value = data.text;
    }
    busy = false;
    byId('thinking').hidden = true;
    if (!state || !state.messages.length) byId('welcome').hidden = false;
    controls();
    if (action === 'automatic') byId('automatic').checked = !!state?.automatic;
    if (changingVoice) {
      voice.value = state.voice ?? 'classic';
      if (!side.hidden && document.activeElement === document.body) voice.focus();
    }
    if (chat && !mobile.matches && !byId('preview').open) input.focus();
    if (!notes && !changingVoice && action!=='bookmark' && action!=='rate' && state?.messages.length) scrollEnd();
  }
}

function showEditor(open) {
  byId('remember').hidden = !open;
  byId('add').setAttribute('aria-expanded', String(open));
  byId('add').setAttribute('aria-label', open ? 'Đóng trình soạn ký ức' : 'Thêm ký ức');
  byId('add').querySelector('use').setAttribute('href', open ? '#x' : '#plus');
  if (open) byId('memory').focus();
}
byId('pin').onclick = () => request('learn',{token:state.token});
byId('dismiss').onclick = () => {
  delete state.suggestion;
  byId('suggestion').hidden = true;
  byId('suggested-text').textContent = '';
  input.focus();
};
flirt.onchange = () => request('flirt', {enabled:flirt.checked, adult:flirt.checked});
voice.onchange = () => request('voice', {voice: voice.value});
byId('add').onclick = () => showEditor(byId('remember').hidden);
byId('memory').oninput = controls;
input.oninput=()=>{
  controls();
  if (!busy) avatar.typing(!!input.value.trim());
};
byId('remember').onsubmit = event => {
  event.preventDefault();
  const text = byId('memory').value.trim();
  if (text) request('remember', {text});
};
byId('clear').onclick = () => {
  if (confirm('Xóa toàn bộ trò chuyện, đánh giá, mẫu hội thoại đã lưu và đặt lại cảm xúc, tâm trạng, mức thân thiết và lựa chọn trêu đùa? Mây vẫn giữ cách xưng hô, ghi chú, sổ trải nghiệm và góp ý đã lưu.')) {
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
  if (state && text) request('chat', {text, searchMode:network.value, gameSource:gameSource.value, consent, provider: state.provider, stream: true, turnId: crypto.randomUUID()});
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
        if (item.progress) {
          avatar.searching();
          byId('thinking').textContent=item.progress;
        }
        if (item.delta) {
          avatar.speaking();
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
function expressionPanel({inner, outward, strategy, restraint}) {
  const strategies={focused:'Tập trung',listen:'Lắng nghe',reserved:'Giữ ý',
    banter:'Đùa nhẹ',candid:'Thẳng thắn',open:'Tự nhiên'};
  const gestures={none:'Để yên','soft-nod':'Gật nhẹ',glance:'Liếc sang bên',tilt:'Nghiêng đầu'};
  const panel=node('details');
  panel.className='expression';
  panel.append(node('summary','Nội tâm và biểu hiện · '+strategies[strategy]));
  const table=node('table');
  const row=(title,inside,outside)=>{
    const tr=node('tr');
    const cell=table.rows.length?'td':'th';
    tr.append(node('th',title),node(cell,inside),node(cell,outside));
    table.append(tr);
  };
  row('PAD','Bên trong','Thể hiện');
  const signed=n=>(n>0?'+':'')+n.toFixed(2).replace('-', '−');
  for (const [key,name] of Object.entries({pleasure:'Dễ chịu',arousal:'Năng lượng',dominance:'Làm chủ'})) {
    row(name,signed(inner[key]),signed(outward.pad[key]));
  }
  panel.append(table,node('p','Mức giữ ý · '+percent(restraint)+' · '+gestures[outward.gesture]),
    node('small','Mô phỏng từ −1 đến +1. Cử chỉ áp dụng khi avatar đang hiện và cho phép chuyển động.'));
  return panel;
}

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
    if (plan.character) {
      const c = plan.character;
      detail.append(node('p',c.situation + ' · ' + c.expression));
      if (c.subject) detail.append(node('p','Chủ đề · ' + c.subject));
      for (const [name,score] of Object.entries(c.drives)) {
        const line = node('div',name);
        line.append(node('span',percent(score)));
        detail.append(line);
      }
    }
    const names = {care:'Quan tâm', explore:'Khám phá', tease:'Trêu đùa', speakUp:'Nêu chính kiến',
      connect:'Gợi chuyện', giveSpace:'Giữ khoảng lặng'};
    for (const [key, score] of Object.entries(motivation).sort((a,b) => b[1] - a[1])) {
      const line = node('div', names[key]);
      line.append(node('span', percent(score)));
      detail.append(line);
    }
    detail.append(node('p', 'Mức tin cậy ' + percent(relationship.trust) + ' · Thoải mái ' + percent(relationship.comfort)));
    container.append(detail);
    if (plan.expression) container.append(expressionPanel(plan.expression));
    if (plan.cognition) {
      const {intent,confidence,review,signals}=plan.cognition;
      const panel=node('details');
      panel.append(node('summary','Cân nhắc trước khi trả lời'));
      panel.append(node('p',intent+' · '+review));
      if (plan.dialogue) {
        const {reading,stance}=plan.dialogue;
        const labels={opinion:'xin ý kiến',feelings:'hỏi cảm xúc',topic:'mời gợi chuyện',
          correction:'đính chính',sharing:'chia sẻ',other:'khác'};
        const claims={factual:'dữ kiện',health:'sức khỏe',personal:'cá nhân',none:'không nêu nhận định'};
        if (reading) panel.append(node('p','System One dự đoán · '+labels[reading.intent]+' · '+claims[reading.claim]+(reading.playful?' · có ý đùa':'')));
        else panel.append(node('small','Nhận diện ý định bằng quy tắc trên máy.'));
        const choice={reason:'Nêu lý do riêng',check:'Cần kiểm chứng',correct:'Sửa nhận định theo tài liệu'};
        if (choice[stance]) panel.append(node('p','Lập trường · '+choice[stance]));
      }
      if (plan.cognition.restraint) panel.append(node('p',plan.cognition.restraint));
      if (confidence!=='Không áp dụng') panel.append(node('p','Căn cứ · '+confidence));
      if (plan.evidence?.excluded) panel.append(node('p','Đã lọc '+plan.evidence.excluded+' kết quả ít liên quan.'));
      const labels={skepticism:'Thận trọng',humor:'Hài hước',assertiveness:'Giữ lập trường',
        flirtation:'Tán tỉnh',mischief:'Tinh quái',jealousy:'Ghen đùa',awareness:'Để ý hoàn cảnh',
        curiosity:'Muốn tìm hiểu',confidence:'Tự tin khi diễn đạt'};
      for (const [key,score] of Object.entries(signals)) {
        const line=node('div',labels[key]);
        line.append(node('span',percent(score)));
        panel.append(line);
      }
      panel.append(node('small','Mức mô phỏng theo tình huống. Độ tự tin không cho biết câu trả lời đúng đến đâu.'));
      container.append(panel);
    }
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
    text: sample.value.trim(), consent,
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

const wiki = byId('wiki');
const keyword = byId('keyword');
const sources = byId('sources');
const wikiStatus = byId('wiki-status');
let lookupController;
byId('lookup').onclick = () => {
  wiki.showModal();
  keyword.focus();
};
byId('close-wiki').onclick = () => wiki.close();
wiki.onclose = () => {
  lookupController?.abort();
  keyword.value = wikiStatus.textContent = '';
  sources.replaceChildren();
};
byId('wiki-form').onsubmit = async event => {
  event.preventDefault();
  const text = keyword.value.trim();
  if (!text || byId('find').disabled) return;
  const {signal} = lookupController = new AbortController();
  byId('find').disabled = keyword.readOnly = true;
  sources.replaceChildren();
  avatar.searching();
  wikiStatus.textContent = 'Đang tra cứu…';
  try {
    const response = await fetch('/api/wiki', {
      method:'POST', headers:{'Content-Type':'application/json'}, signal,
      body:JSON.stringify({text,confirmed:true})
    });
    const data = await response.json();
    if (signal.aborted) return;
    if (!response.ok) {
      wikiStatus.textContent = data.error;
      return;
    }
    wikiStatus.textContent = data.articles.length
      ? 'Truy cập lúc ' + new Date(data.accessed).toLocaleString('vi-VN')
      : 'Không tìm thấy trích đoạn. Thử từ khóa khác.';
    for (const article of data.articles) {
      const link = node('a',article.title);
      link.href = article.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      sources.append(link,node('p',article.extract));
    }
  } catch {
    if (!signal.aborted) wikiStatus.textContent = 'Chưa kết nối được với ứng dụng.';
  } finally {
    if (!busy && lookupController.signal===signal) avatar.idle();
    byId('find').disabled = keyword.readOnly = false;
  }
};

const preview=byId('preview');
const publicQuery=byId('public-query');
let proposedTurn;
function previewSearch(plan,data) {
  proposedTurn=data;
  const game=plan.provider!=='wiki';
  byId('disclosure').textContent=game
    ? (plan.alternate?'Tra Steam. Nếu không có kết quả, Mây sẽ thử GOG.':'Mở danh sách game mới của '+(plan.provider==='gog'?'GOG':'Steam')+'.')+' Không gửi nội dung trò chuyện.'
    : 'Chỉ gửi từ khóa bên dưới đến Wikipedia tiếng Việt. Bạn có thể sửa trước khi gửi.';
  publicQuery.value=plan.query;
  publicQuery.readOnly=game;
  preview.showModal();
  (game ? byId('approve') : publicQuery).focus();
}
byId('back').onclick=()=>preview.close();
preview.onclose=()=>{proposedTurn=undefined;publicQuery.value='';};
byId('approval').onsubmit=event=>{
  event.preventDefault();
  const data={...proposedTurn,confirmed:true,query:publicQuery.value.trim()};
  preview.close();
  request('chat',data);
};
byId('local-only').onclick=()=>{
  const data={...proposedTurn,searchMode:'off'};
  preview.close();
  request('chat',data);
};

function sourceList(evidence) {
  const list=node('details');
  list.className='citations';
  const label=evidence.status==='saved'?'Thư viện':evidence.provider==='steam'?'Steam':evidence.provider==='gog'?'GOG':'Wikipedia · CC BY-SA';
  list.append(node('summary',label+' · '+evidence.articles.length+' nguồn · '+new Date(evidence.accessed).toLocaleString('vi-VN')));
  for (const note of evidence.diagnostics??[]) list.append(node("small",note));
  evidence.articles.forEach((a,i)=>list.append(referenceRow(a,false,i,evidence)));
  return list;
}
function referenceRow(a,inLibrary,index,evidence) {
  const row=node('div');
  row.className='reference';
  const link=node('a',(inLibrary?'':'['+(index+1)+'] ')+a.title);
  link.href=a.url;
  link.target='_blank';
  link.rel='noopener noreferrer';
  row.append(link,node('div',a.extract));
  if (inLibrary) row.append(node('small',new Date(a.accessed).toLocaleDateString('vi-VN')));
  if (inLibrary || (evidence.provider==='wiki' && evidence.status==='live')) {
    const exists=state.references.some(r=>r.url===a.url);
    if (!inLibrary && exists) row.append(node('small','Đã lưu'));
    else {
      const action=node('button',inLibrary?'Bỏ khỏi thư viện':'Lưu trích đoạn');
      action.onclick=()=>request('bookmark',{url:a.url,accessed:evidence?.accessed,remove:inLibrary});
      row.append(action);
    }
  }
  return row;
}

// Editing a training pair never rewrites the live conversation.
const datasetBox=byId('dataset');
const datasetContent=byId('dataset-content');
const datasetError=byId('dataset-error');
let datasetBusy=false;
function datasetButton(label,handler) {
  const button=node('button',label);
  button.type='button';
  button.onclick=handler;
  return button;
}
async function datasetRequest(data,onSuccess) {
  if(datasetBusy) return;
  datasetBusy=true;
  datasetError.textContent='';
  datasetContent.inert=true;
  try {
    const response=await fetch('/api/dataset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const result=await response.json();
    if(!response.ok) throw Error(result.error);
    onSuccess(result);
  } catch(error) {
    datasetError.textContent=error.message;
    datasetBox.scrollTop=0;
  } finally {
    datasetBusy=false;
    datasetContent.inert=false;
  }
}
function openDataset(initial) {
  if(busy || datasetBusy) return;
  datasetContent.replaceChildren();
  datasetBox.showModal();
  datasetRequest({action:'list'},result=>{
    if(initial) editSample(result.rows.find(r=>r.key===initial.key) || initial);
    else showDataset(result);
  });
}
byId('dataset-open').onclick=()=>openDataset();
byId('dataset-close').onclick=()=>datasetBox.close();
datasetBox.oncancel=event=>{if(datasetBusy) event.preventDefault();};
datasetBox.onclose=()=>datasetContent.replaceChildren();

function editSample(row) {
  datasetError.textContent='';
  const fields={};
  datasetContent.replaceChildren(node('p','Sửa bản sao để loại thông tin riêng. Lịch sử gốc vẫn giữ nguyên.'));
  for(const [key,label] of Object.entries({prompt:'Tin người dùng',rejected:'Câu cần thay',chosen:'Câu mong muốn'})) {
    const wrap=node('label',label);
    const input=fields[key]=node('textarea');
    input.rows=3;
    input.maxLength=1500;
    input.value=row[key];
    wrap.append(input);
    datasetContent.append(wrap);
  }
  const actions=node('div');
  const update=action=>{
    if(action==='approve' && !confirm('Bạn đã ẩn thông tin riêng, có quyền sử dụng cả ba đoạn và đồng ý đưa mẫu này vào tệp huấn luyện?')) return;
    if(action==='delete' && !confirm('Xóa mẫu này? Nội dung chat gốc vẫn còn.')) return;
    const data={action,key:row.key,revision:row.revision,confirmed:action==='approve'};
    if(action!=='delete') for(const key in fields) data[key]=fields[key].value;
    datasetRequest(data,showDataset);
  };
  actions.append(datasetButton('Lưu nháp',()=>update('save')),datasetButton('Duyệt để xuất',()=>update('approve')),
    datasetButton('Quay lại',()=>datasetRequest({action:'list'},showDataset)));
  if(row.revision) actions.append(datasetButton('Xóa mẫu',()=>update('delete')));
  datasetContent.append(actions);
  datasetBox.scrollTop=0;
}
function showDataset({rows,ready}) {
  const approved=rows.filter(r=>r.approved).length;
  const summary=node('strong',rows.length+' mẫu · '+(rows.length-approved)+' nháp · '+approved+' đã duyệt · '+ready+' có thể xuất');
  const actions=node('div');
  for(const format of ['sft','dpo']) {
    const button=datasetButton('Tải '+format.toUpperCase(),()=>datasetRequest({action:'export',format},({lines})=>{
      if(!lines.length) throw Error('Không còn mẫu có thể xuất.');
      const url=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'application/x-ndjson'}));
      const link=node('a');
      link.href=url;
      link.download='may-'+format+'.jsonl';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }));
    button.disabled=!ready;
    actions.append(button);
  }
  datasetContent.replaceChildren(summary,actions,node('p',rows.length
    ?'SFT gồm tin và câu mong muốn. DPO có thêm câu cần thay. Khi trùng tin, ưu tiên lượt chat mới nhất đủ điều kiện.'
    :'Mở “Đánh giá câu này” dưới một câu của Mây rồi chọn “Viết lại câu trả lời”.'));
  for(const row of rows) {
    const button=datasetButton('',()=>editSample(row));
    button.className='sample-row';
    button.append(node('small',!row.allowed?'Bộ lọc đã chặn':row.approved?'Đã duyệt':'Nháp'),node('span',row.prompt),node('span',row.chosen));
    datasetContent.append(button);
  }
  datasetBox.scrollTop=0;
}
