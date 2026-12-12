(() => {
  const $ = (id) => document.getElementById(id);
  const inputs = { wear: $('wear'), rpm: $('rpm'), torque: $('torque'), air: $('air'), process: $('process') };
  const initial = { grade: 'M', wear: 120, rpm: 1780, torque: 28, air: 298.2, process: 309.8 };
  const presets = {
    normal: { ...initial },
    twf: { grade: 'H', wear: 202, rpm: 1450, torque: 65, air: 298.2, process: 309.8 },
    hdf: { grade: 'M', wear: 110, rpm: 1780, torque: 28, air: 301.2, process: 309.5 },
    pwf: { grade: 'M', wear: 100, rpm: 2450, torque: 75, air: 298.2, process: 309.8 },
    blind: { grade: 'L', wear: 80, rpm: 1780, torque: 28, air: 298.2, process: 309.8 }
  };
  const gradeNames = { L: 'Low', M: 'Medium', H: 'High' };
  let grade = 'M', chart = null, chartMode = 'threshold', latest = null;
  const fmt = (n, digits = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const setRangeFill = (el) => el.style.setProperty('--fill', `${((+el.value - +el.min) / (+el.max - +el.min)) * 100}%`);
  const setGrade = (g) => { grade = g; document.querySelectorAll('[data-grade]').forEach(b => b.classList.toggle('selected', b.dataset.grade === g)); $('gradeValue').textContent = `${g} · ${gradeNames[g]}`; $('gradeSummary').innerHTML = `${g}<span class="grade-label">${gradeNames[g]}</span>`; document.querySelectorAll('.quality-dots i').forEach((d, i) => d.classList.toggle('on', i === ({ L: 0, M: 1, H: 2 }[g]))); };
  function update() {
    const v = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, +el.value])); v.grade = grade;
    Object.values(inputs).forEach(setRangeFill);
    $('wearOut').innerHTML = `${fmt(v.wear)} <small>min</small>`; $('rpmOut').innerHTML = `${fmt(v.rpm)} <small>rpm</small>`; $('torqueOut').innerHTML = `${fmt(v.torque)} <small>Nm</small>`; $('airOut').innerHTML = `${fmt(v.air, 1)} <small>K</small>`; $('processOut').innerHTML = `${fmt(v.process, 1)} <small>K</small>`;
    const power = v.torque * v.rpm * 2 * Math.PI / 60, delta = v.process - v.air;
    $('powerVal').textContent = fmt(power); $('deltaVal').textContent = fmt(delta, 1); $('wearVal').textContent = fmt(v.wear);
    const hdf = delta < 8.6 && v.air >= 300.5, hdfWatch = delta < 9 && v.air >= 300.5;
    const pwf = power < 3500 || power > 9000, pwfWatch = power >= 8500 && power <= 9000;
    const twf = v.wear >= 195, wearWatch = v.wear >= 190, lateLoad = v.wear >= 160 && v.wear < 195 && v.rpm <= 1600 && v.torque >= 50;
    const alerts = [twf || wearWatch || lateLoad, hdfWatch, pwf || pwfWatch, grade === 'L'];
    latest = { v, power, delta, hdf, hdfWatch, pwf, pwfWatch, twf, wearWatch, lateLoad, alerts };
    setMetric('power', power, 3500, 9000, pwf ? '위험' : pwfWatch ? '주의' : '정상 범위', pwf ? 'danger' : pwfWatch ? 'warn' : 'good', 0, 12000);
    setMetric('delta', delta, 8.6, 9, hdf ? 'HDF 위험' : hdfWatch ? '주의' : '정상 범위', hdf ? 'danger' : hdfWatch ? 'warn' : 'good', 0, 15);
    setMetric('wear', v.wear, 190, 195, twf ? '교체 권고' : wearWatch || lateLoad ? '주의' : '정상 범위', twf ? 'danger' : wearWatch || lateLoad ? 'warn' : 'good', 0, 260);
    renderDiagnosis(); renderChart();
  }
  function setMetric(name, value, low, high, label, cls, min, max) {
    const status = $(`${name}Status`); status.textContent = label; status.className = `metric-status ${cls}`;
    const meter = $(`${name}Meter`); meter.style.left = `calc(${Math.max(1, Math.min(98, (value-min)/(max-min)*100))}% - 3px)`;
  }
  function renderDiagnosis() {
    const { v, power, delta, hdf, hdfWatch, pwf, pwfWatch, twf, wearWatch, lateLoad } = latest;
    const items = [];
    if (twf) items.push({ level:'danger', title:'목표 1 · TWF / 공구 마모', desc:`마모 ${fmt(v.wear)}분 — 195~200분 이상 위험, 공구 교체 및 수명 확인이 필요합니다.` });
    else if (wearWatch || lateLoad) items.push({ level:'warn', title:'목표 1 · 마모 후반부 부하', desc:`${fmt(v.wear)}분${lateLoad ? ' · 저속·고토크 부하 중첩' : ''} — 부하를 제한하고 공구 상태를 확인하세요.` });
    else items.push({ level:'good', title:'목표 1 · 공구 마모', desc:'마모 시간 190분 미만 — 정상 관리 구간' });
    if (hdf) items.push({ level:'danger', title:'목표 2 · HDF 열방출 실패 위험', desc:`ΔT ${fmt(delta,1)}K · 대기 ${fmt(v.air,1)}K — 절삭유 유량과 열교환 상태를 점검하세요.` });
    else if (hdfWatch) items.push({ level:'warn', title:'목표 2 · 열방출 주의', desc:`ΔT ${fmt(delta,1)}K — 9.0K 미만입니다. 절삭유 회로를 확인하세요.` });
    else items.push({ level:'good', title:'목표 2 · 열방출', desc:`온도차 ${fmt(delta,1)}K — 열방출 지표 정상` });
    if (pwf) items.push({ level:'danger', title:'목표 2 · PWF 동력 이탈', desc:`구동 출력 ${fmt(power)}W — 3,500~9,000W 범위 밖입니다. RPM·토크 설정을 확인하세요.` });
    else if (pwfWatch) items.push({ level:'warn', title:'목표 2 · 출력 상한 주의', desc:`구동 출력 ${fmt(power)}W — 8,500W 이상입니다. 부하 상승을 주시하세요.` });
    else items.push({ level:'good', title:'목표 2 · 구동 출력', desc:`구동 출력 ${fmt(power)}W — 관리 범위 정상` });
    const faults = items.filter(x=>x.level==='danger').length, warns=items.filter(x=>x.level==='warn').length;
    const gradeNote = v.grade === 'L';
    $('alertCount').textContent = faults + warns + (gradeNote ? 1 : 0);
    const state = faults ? '위험 감지' : warns || gradeNote ? (warns ? '주의 필요' : '사각지대 점검') : '정상 운전';
    $('lineState').textContent = state; $('stateSub').textContent = faults ? '즉시 현장 확인 및 조치가 필요합니다' : warns || gradeNote ? '조치 가이드와 점검 항목을 확인하세요' : '모든 지표가 관리 범위 내입니다';
    $('stateBulb').textContent = faults ? '!' : warns || gradeNote ? '!' : '✓'; $('stateBulb').style.color = faults ? 'var(--red)' : warns || gradeNote ? 'var(--amber)' : 'var(--green)'; $('stateBulb').style.background = faults ? '#3a2228' : warns || gradeNote ? '#392f1e' : '#183027'; $('statePulse').style.background = faults ? 'var(--red)' : warns || gradeNote ? 'var(--amber)' : 'var(--green)';
    $('alertSummary').textContent = faults ? `${faults}건 위험` : warns ? `${warns}건 주의` : gradeNote ? '현장 점검 권고' : '정상 범위'; $('alertSummary').className = `status-tag ${faults ? 'red-tag' : warns || gradeNote ? 'amber-tag' : 'green-tag'}`;
    $('diagnosisIcon').textContent = faults ? '!' : warns || gradeNote ? '!' : '✓'; $('diagnosisIcon').style.color = faults ? 'var(--red)' : warns || gradeNote ? 'var(--amber)' : 'var(--green)'; $('diagnosisIcon').style.background = faults ? '#3a2228' : warns || gradeNote ? '#392f1e' : '#183027';
    $('diagnosisTitle').textContent = faults ? '이상 징후 감지' : warns || gradeNote ? '주의 항목 확인' : '현재 상태 진단'; $('severity').textContent = faults ? '위험' : warns || gradeNote ? '주의' : '정상'; $('severity').className = `severity-pill ${faults ? 'danger-severity' : warns || gradeNote ? 'warn-severity' : 'good-severity'}`;
    $('diagnosisDesc').textContent = faults ? '위험 지표가 감지되었습니다. 현장 조치 가이드를 확인하고 조건을 안정화하세요.' : warns || gradeNote ? '주의 또는 점검 권고 항목이 있습니다. 조치 가이드를 확인하세요.' : '주요 지표가 정상 운전 범위에 있습니다. 공정 조건을 유지하세요.';
    $('diagnosisList').innerHTML = items.map(i=>`<div class="diagnosis-row"><span class="row-check ${i.level}">${i.level==='good'?'✓':'!'}</span><span><b>${i.title}</b><small>${i.desc}</small></span><span class="row-state ${i.level}">${i.level==='good'?'정상':i.level==='warn'?'주의':'위험'}</span></div>`).join('') + `<div class="diagnosis-row"><span class="row-check info">i</span><span><b>목표 3 · Type & RNF 사각지대</b><small>${v.grade==='L'?'L등급은 고장이 약 235건으로 가장 집중된 등급입니다.':'센서 임계치만으로 무작위 고장을 모두 포착할 수 없습니다.'} RNF p=0.301 — 현장 점검 병행</small></span><span class="row-state info-state">점검 권고</span></div>`;
    renderAction(faults, warns, gradeNote);
  }
  function renderAction(faults, warns, gradeNote) {
    const {v,power,delta,hdf, pwf,twf,wearWatch,lateLoad}=latest;
    let title='현재 운전 조건 유지', text='공구 마모와 열·동력 지표가 기준 내에 있습니다. 계획된 순회 점검 주기를 유지하세요.';
    if(twf){title='공구 교체 및 부하 안정화';text=`마모 ${fmt(v.wear)}분은 위험 구간입니다. 공구를 교체하고 공구 수명 카운터와 가공면 품질을 확인하세요.`}
    else if(hdf){title='열방출 계통 즉시 점검';text=`ΔT ${fmt(delta,1)}K 및 대기온도 ${fmt(v.air,1)}K 조건에서 HDF 위험입니다. 절삭유 유량·온도, 필터 막힘, 열교환기를 점검하세요.`}
    else if(pwf){title='주축 부하 조건 조정';text=`출력 ${fmt(power)}W가 관리 범위를 벗어났습니다. RPM·토크 설정과 스핀들 부하를 확인하고 공정 조건을 조정하세요.`}
    else if(wearWatch||lateLoad){title='공구 수명 관리 강화';text=`마모 후반부${lateLoad?' 저속·고토크 부하 중첩':''} 조건입니다. 가공 부하를 제한하고 공구 교체 시점을 앞당겨 검토하세요.`}
    else if(warns){title='주의 지표 추세 확인';text='임계치에 근접한 지표가 있습니다. 다음 사이클의 출력·온도차를 확인하고 예방 점검을 수행하세요.'}
    const checklist = gradeNote ? ['공구 마모·치핑과 가공면 버(burr) 상태 확인','스핀들 진동·이상음 및 부하 이력 확인','치수 측정 결과와 공정 내 편차 샘플링','절삭유 유량·노즐 방향 및 칩 배출 확인'] : ['스핀들 진동 및 이상음 확인','절삭유 유량 · 노즐 방향 점검','공구 마모 상태 및 칩 배출 확인'];
    $('actionContent').innerHTML=`<div class="action-lead"><span class="action-check ${faults?'bad':warns?'caution':''}">${faults?'!':warns?'!':'✓'}</span><b>${title}</b></div><p>${text}</p>${gradeNote?'<div class="rnfbanner"><b>RNF 사각지대</b> · 랜덤 고장 확률 p=0.301. 센서 수치가 정상이어도 작업자 순회 점검과 품질 샘플링을 병행하세요.</div>':''}<div class="action-divider"></div><div class="check-title"><span>현장 점검 체크리스트</span><span>${checklist.length} ITEMS</span></div>${checklist.map(s=>`<label class="check-item"><input type="checkbox"><span class="custom-check"></span><span>${s}</span></label>`).join('')}`;
  }
  function renderChart() {
    const fallback=$('chartFallback'), canvas=$('mainChart');
    if(!window.Chart){fallback.style.display='grid';return} fallback.style.display='none';
    const {v,power,delta}=latest;
    if(chart) chart.destroy();
    const common={responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#15212a',titleColor:'#dce6ed',bodyColor:'#a9b8c3',borderColor:'#34434e',borderWidth:1,titleFont:{family:'DM Mono',size:9},bodyFont:{family:'DM Mono',size:9},displayColors:false}},scales:{x:{grid:{color:'#1d2a34'},ticks:{color:'#798894',font:{family:'DM Mono',size:8}},border:{color:'#26343e'}},y:{grid:{color:'#1d2a34'},ticks:{color:'#798894',font:{family:'DM Mono',size:8}},border:{display:false}}}};
    if(chartMode==='threshold'){
      const vals=[Math.min(130,power/9000*100),Math.min(130,delta/15*100),v.wear/260*100];
      chart=new Chart(canvas,{type:'bar',data:{labels:['구동 출력 · P','온도차 · ΔT','공구 마모 · Wear'],datasets:[{data:vals,backgroundColor:vals.map((x,i)=>i===0?(power<3500||power>9000?'#ff6f7580':power>=8500?'#f1b64f80':'#68aaff80'):i===1?(delta<8.6?'#ff6f7580':delta<9?'#f1b64f80':'#f1b64f80'):v.wear>=195?'#ff6f7580':v.wear>=190?'#f1b64f80':'#ae91ff80'),borderColor:vals.map((x,i)=>i===0?'#68aaff':i===1?'#f1b64f':'#ae91ff'),borderWidth:1,borderRadius:4,barThickness:19}]},options:{...common,indexAxis:'y',scales:{x:{...common.scales.x,min:0,max:130,ticks:{...common.scales.x.ticks,callback:x=>`${x}%`}},y:{...common.scales.y,grid:{display:false}}}}});
    }else{
      const dots=[]; for(let i=0;i<40;i++){const rpm=1250+((i*389)%1580),torque=8+((i*17)%50);dots.push({x:rpm,y:torque})} dots.push({x:v.rpm,y:v.torque});
      chart=new Chart(canvas,{type:'scatter',data:{datasets:[{label:'AI4I 운전 분포 (표본)',data:dots.slice(0,-1),backgroundColor:'#58717d80',pointRadius:3},{label:'현재 입력값',data:[dots[dots.length-1]],backgroundColor:'#46d5a0',borderColor:'#b7ffe5',borderWidth:2,pointRadius:7,pointHoverRadius:8}]},options:{...common,scales:{x:{...common.scales.x,min:1150,max:2900,title:{display:true,text:'Rotational speed (rpm)',color:'#8998a4',font:{size:8}}},y:{...common.scales.y,min:3,max:80,title:{display:true,text:'Torque (Nm)',color:'#8998a4',font:{size:8}}}}}});
    }
  }
  document.querySelectorAll('[data-grade]').forEach(b=>b.addEventListener('click',()=>{setGrade(b.dataset.grade); update()}));
  Object.values(inputs).forEach(el=>el.addEventListener('input',update));
  document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>{const data=presets[b.dataset.preset];setGrade(data.grade);Object.entries(inputs).forEach(([k,el])=>el.value=data[k]);document.querySelectorAll('.preset').forEach(x=>x.classList.toggle('active',x===b));update()}));
  document.querySelectorAll('[data-chart]').forEach(b=>b.addEventListener('click',()=>{chartMode=b.dataset.chart;document.querySelectorAll('.chart-tab').forEach(x=>x.classList.toggle('active',x===b));renderChart()}));
  $('resetBtn').addEventListener('click',()=>{setGrade(initial.grade);Object.entries(inputs).forEach(([k,el])=>el.value=initial[k]);document.querySelectorAll('.preset').forEach(x=>x.classList.toggle('active',x.dataset.preset==='normal'));document.querySelectorAll('.check-item input').forEach(x=>x.checked=false);update()});
  $('copyBtn').addEventListener('click',async()=>{const {v,power,delta,twf,hdf,pwf}=latest;const text=`[PT OPS CNC 예지보전 요약]\n제품 등급: ${grade} (${gradeNames[grade]})\n공구 마모: ${fmt(v.wear)} min | 주축: ${fmt(v.rpm)} rpm | 토크: ${fmt(v.torque)} Nm\n구동 출력: ${fmt(power)} W | 온도차 ΔT: ${fmt(delta,1)} K\n판정: ${$('lineState').textContent}\n위험 항목: ${[twf?'TWF/마모':null,hdf?'HDF/열방출':null,pwf?'PWF/동력':null].filter(Boolean).join(', ')||'없음'}\n현장 점검: L등급 고장 집중(약 235건), RNF 사각지대 p=0.301 — 센서 정상 시에도 순회 점검 병행`;try{await navigator.clipboard.writeText(text);$('copyFeedback').textContent='요약을 복사했습니다.'}catch{$('copyFeedback').textContent='복사 권한을 확인하세요.'}setTimeout(()=>$('copyFeedback').textContent='',2500)});
  const tick=()=>{const d=new Date();$('clock').textContent=d.toLocaleTimeString('ko-KR',{hour12:false});$('updatedAt').textContent=d.toLocaleTimeString('ko-KR',{hour12:false})}; tick();setInterval(tick,1000);
  setGrade('M'); update();
})();
