// 页面状态管理
const state = {
    currentQuestion: '',
    selectedNote: null,
    noteType: null,
    conversationStep: 0, // 0: 初始, 1: 已输入问题, 2: 已显示引导, 3: 已显示专家卡片
    analysisType: null // 'account' 或 'note'
};

// DOM 元素
const elements = {
    chatContainer: document.getElementById('chatContainer'),
    userInput: document.getElementById('userInput'),
    sendBtn: document.getElementById('sendBtn'),
};

// 工具函数
function scrollToBottom() {
    setTimeout(() => {
        elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
    }, 50);
}

// 等待函数（异步延时）
function wait(ms) {
    return new Promise(r => setTimeout(r, ms));
}

// 「打字中…」三点动画
let typingEl = null;
function showTyping() {
    const row = document.createElement('div');
    row.className = 'system-card typing-row';
    row.innerHTML = `
        <div class="typing">
            <div class="tdot"></div>
            <div class="tdot"></div>
            <div class="tdot"></div>
        </div>
    `;
    elements.chatContainer.appendChild(row);
    typingEl = row;
    scrollToBottom();
}
function hideTyping() {
    if (typingEl) {
        typingEl.remove();
        typingEl = null;
    }
}

function addUserBubble(text) {
    const bubble = document.createElement('div');
    bubble.className = 'user-bubble';
    bubble.innerHTML = `<div class="user-bubble-content">${escapeHtml(text)}</div>`;
    elements.chatContainer.appendChild(bubble);
    scrollToBottom();
}

function addSystemCard(content) {
    const card = document.createElement('div');
    card.className = 'system-card';
    card.innerHTML = `<div class="system-card-content">${content}</div>`;
    elements.chatContainer.appendChild(card);
    scrollToBottom();
}

function addExpertCard() {
    const card = document.createElement('div');
    card.className = 'expert-card';
    card.innerHTML = `
        <div class="expert-card-content">
            <div class="expert-header">
                <div class="expert-avatar">
                    <img src="http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/22c7f224-8b5e-45e2-9f13-a3bdc45cfb1d.png?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094025519&Signature=nmdizU9HSU3Xid9ptL4Kk16qGrU%3D" alt="杰瑞Chang">
                </div>
                <div class="expert-info">
                    <h2 class="expert-name">杰瑞Chang</h2>
                    <p class="expert-bio">
                        📷影像创作 &amp; 创作者工具<br>
                        🤖把工具用出质感<br>
                        💼前500强品牌背景｜一人创业公司
                    </p>
                </div>
            </div>

            <div class="expert-service">
                <div class="service-item">
                    <div class="service-icon">📊</div>
                    <div class="service-text">
                        <h3>账号分析</h3>
                        <p>深度分析你的账号数据，找出增长瓶颈</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    elements.chatContainer.appendChild(card);
    scrollToBottom();
}

// 独立的「按钮选择」卡片，紧跟在杰瑞介绍卡之后弹出
function addServiceCard() {
    const card = document.createElement('div');
    card.className = 'system-card';
    card.innerHTML = `
        <div class="service-card-content">
            <div class="expert-buttons">
                <button class="expert-btn primary" onclick="startAccountAnalysis()">账号分析</button>
                <button class="expert-btn secondary" onclick="startNoteAnalysis()">笔记分析</button>
            </div>
        </div>
    `;
    elements.chatContainer.appendChild(card);
    scrollToBottom();
}

function addInputCard(title, placeholder, buttonText, callback) {
    const card = document.createElement('div');
    card.className = 'input-card';
    const inputId = 'input-' + Date.now();
    const btnId = 'btn-' + Date.now();
    
    card.innerHTML = `
        <div class="input-card-title">${title}</div>
        <input type="text" id="${inputId}" class="input-card-input" placeholder="${placeholder}" maxlength="200">
        <button id="${btnId}" class="input-card-btn">${buttonText}</button>
    `;
    
    elements.chatContainer.appendChild(card);
    
    const inputEl = document.getElementById(inputId);
    const btnEl = document.getElementById(btnId);
    
    btnEl.addEventListener('click', () => {
        const value = inputEl.value.trim();
        if (value) {
            callback(value);
        } else {
            alert('请输入内容');
        }
    });
    
    inputEl.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            btnEl.click();
        }
    });
    
    scrollToBottom();
    inputEl.focus();
}

function addLoadingCard(title) {
    const card = document.createElement('div');
    card.className = 'loading-card';
    const progressId = 'progress-' + Date.now();
    const percentId = 'percent-' + Date.now();
    
    card.innerHTML = `
        <div class="loading-title">${title}</div>
        <div class="progress-bar">
            <div id="${progressId}" class="progress-fill"></div>
        </div>
        <div class="progress-text"><span id="${percentId}">0</span>%</div>
    `;
    
    elements.chatContainer.appendChild(card);
    scrollToBottom();
    
    return { progressId, percentId };
}

function startLoadingProgress(title, duration = 2500) {
    return new Promise((resolve) => {
        const { progressId, percentId } = addLoadingCard(title);
        const progressFill = document.getElementById(progressId);
        const progressPercent = document.getElementById(percentId);
        
        let progress = 0;
        const startTime = Date.now();
        
        function updateProgress() {
            const elapsed = Date.now() - startTime;
            progress = Math.min((elapsed / duration) * 100, 100);
            
            progressFill.style.width = progress + '%';
            progressPercent.textContent = Math.floor(progress);
            
            if (progress < 100) {
                requestAnimationFrame(updateProgress);
            } else {
                setTimeout(resolve, 300);
            }
        }
        
        updateProgress();
    });
}

function addResultCard(title, data, suggestions) {
    // 兼容老入口：账号分析走「诊断报告」结构；笔记分析仍走旧结构
    if (title === '账号诊断报告') {
        addDiagnosisCard();
        return;
    }

    const card = document.createElement('div');
    card.className = 'result-card';
    
    let gridHtml = '<div class="result-grid">';
    data.forEach(item => {
        gridHtml += `
            <div class="result-item">
                <span class="result-label">${item.label}</span>
                <span class="result-value">${item.value}</span>
            </div>
        `;
    });
    gridHtml += '</div>';
    
    let suggestionsHtml = '';
    if (suggestions && suggestions.length > 0) {
        suggestionsHtml = `
            <div class="result-analysis">
                <div class="result-analysis-title">分析建议</div>
                <ul class="result-analysis-list">
                    ${suggestions.map(s => `<li>${s}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    card.innerHTML = `
        <div class="result-title">${title}</div>
        ${gridHtml}
        ${suggestionsHtml}
        <button class="result-btn" onclick="resetConversation()">下次分析</button>
    `;
    
    elements.chatContainer.appendChild(card);
    scrollToBottom();
}

// 「账号诊断报告」卡片
function addDiagnosisCard() {
    const goodPoints = [
        {
            title: '账号方向',
            summary: '定位清晰，垂直度高，粉丝画像精准',
            detail: 'UIUC CS → 硅谷4年 → 上海算法工程师，这个身份标签极具辨识度。vlog 内容紧贴"高学历 / 大厂程序员的真实生活"，天然筛选出同类人群（留学生、互联网从业者、向往硅谷生活的年轻人），粉丝画像不散。'
        },
        {
            title: '评论区互动',
            summary: '互动率高，粉丝关系真实',
            detail: '18.1 万获赞收藏配 3.6 万粉，比例健康。笔记评论区出现真实争议讨论（如"感觉没什么内涵"获 50 赞），说明内容能触发真实情绪反应，不是无效流量。'
        }
    ];

    const adjustPoints = [
        {
            title: '发布频率',
            summary: '发文节奏不稳定',
            detail: '从笔记内容来看，有明显的断更痕迹（同一篇笔记编辑于 2025-03-04，距上一篇时间跨度不规律）。日常 vlog 类账号对更新频率依赖强，断更会直接导致推荐权重下降，建议固定每周 2-3 篇。'
        },
        {
            title: '内容类型偏单一',
            summary: 'vlog 占比过高，缺少钩子型内容',
            detail: '目前几乎全是 vlog 形式，缺少"干货向"或"话题向"内容配合引流。建议增加以下类型：',
            bullets: [
                '<strong>数据型</strong>：硅谷 vs 上海算法工程师薪资 / 生活成本对比',
                '<strong>经验型</strong>：UIUC CS 申请 / 留学经验',
                '<strong>话题型</strong>：程序员的某个真实困惑抛出来引发讨论'
            ]
        }
    ];

    const renderRow = (p) => `
        <div class="diagnosis-row">
            <div class="diagnosis-row-content">
                <div class="diagnosis-row-head">
                    <span class="diagnosis-row-label">${p.title}</span>
                    <span class="diagnosis-row-summary">— ${p.summary}</span>
                </div>
                <div class="diagnosis-row-text">${p.detail}</div>
                ${p.bullets ? `
                    <ul class="diagnosis-row-bullets">
                        ${p.bullets.map(b => `<li>${b}</li>`).join('')}
                    </ul>
                ` : ''}
            </div>
        </div>
    `;

    const card = document.createElement('div');
    card.className = 'diagnosis-card-wrap';
    card.innerHTML = `
        <div class="diagnosis-card">
            <div class="diagnosis-header">
                <span class="diagnosis-tag">账号诊断报告</span>
            </div>

            <div class="diagnosis-account">
                <div class="diagnosis-avatar">
                    <img src="http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/3faeb25f-e34f-4124-8e81-8ed54dcf7e3c.png?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094027970&Signature=lQtVSyWx%2BuUOb8Jhc8AdFEsWCVM%3D" alt="头像">
                </div>
                <div class="diagnosis-account-info">
                    <div class="diagnosis-account-name">Sup</div>
                    <div class="diagnosis-account-meta">粉丝 3.6万 · 笔记 86 · 获赞收藏 18.1万</div>
                </div>
            </div>

            <div class="diagnosis-section">
                <div class="diagnosis-section-title good">
                    <span class="diagnosis-section-dot"></span>做得好
                </div>
                ${goodPoints.map(renderRow).join('')}
            </div>

            <div class="diagnosis-section">
                <div class="diagnosis-section-title warn">
                    <span class="diagnosis-section-dot"></span>要调整
                </div>
                ${adjustPoints.map(renderRow).join('')}
            </div>

            <div class="diagnosis-buttons">
                <button class="diagnosis-btn primary" onclick="startNoteAnalysis()">笔记诊断</button>
                <button class="diagnosis-btn secondary" onclick="alert('敬请期待')">内容规划</button>
            </div>
        </div>
    `;
    elements.chatContainer.appendChild(card);
    scrollToBottom();
}

function addChoiceCard(title, choices, callback) {
    const card = document.createElement('div');
    card.className = 'choice-card';
    
    let choicesHtml = '<div class="choice-buttons">';
    choices.forEach((choice, index) => {
        choicesHtml += `<button class="choice-btn" onclick="handleChoice(${index}, '${choice.value}')">${choice.label}</button>`;
    });
    choicesHtml += '</div>';
    
    card.innerHTML = `
        <div class="choice-title">${title}</div>
        ${choicesHtml}
    `;
    
    elements.chatContainer.appendChild(card);
    scrollToBottom();
    
    window.handleChoice = (index, value) => {
        callback(value);
    };
}

function addNoteListCard(notes, noteType = 'published') {
    const wrap = document.createElement('div');
    wrap.className = 'note-list-wrap';

    const tagText = noteType === 'published' ? '已发布' : '草稿箱';

    let notesHtml = '<div class="note-pic-list">';
    notes.forEach((note, index) => {
        notesHtml += `
            <div class="note-pic-item" onclick="selectNote(${index}, this)">
                <img src="${note.image}" alt="${escapeHtml(note.title)}">
            </div>
        `;
    });
    notesHtml += '</div>';

    wrap.innerHTML = `
        <div class="note-list-card-v2">
            <div class="note-list-tag-row">
                <span class="diagnosis-tag">${tagText}</span>
            </div>
            ${notesHtml}
        </div>
        <button class="note-confirm-btn" onclick="confirmNoteSelection()">确认</button>
    `;

    elements.chatContainer.appendChild(wrap);
    scrollToBottom();

    window.selectNote = (index, element) => {
        document.querySelectorAll('.note-pic-item').forEach(el => el.classList.remove('selected'));
        element.classList.add('selected');
        state.selectedNote = notes[index];
    };
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 交互流程函数
function handleUserInput() {
    const question = elements.userInput.value.trim();
    if (!question) return;
    
    addUserBubble(question);
    state.currentQuestion = question;
    elements.userInput.value = '';
    
    // 显示引导文案
    setTimeout(() => {
        addSystemCard('想清楚看到自己账号的问题？先摸清现状，决策才有把握。我帮你接入<strong>杰瑞Chang</strong>的账号运营经验包，让他来为你做专业的账号分析。');
        
        // 显示专家卡片，再延迟显示服务/选择卡
        setTimeout(() => {
            addExpertCard();
            setTimeout(() => {
                addServiceCard();
                state.conversationStep = 3;
            }, 500);
        }, 500);
    }, 300);
}

function startAccountAnalysis() {
    state.analysisType = 'account';
    addInputCard(
        '请输入你的小红书账号链接',
        '例如：https://www.xiaohongshu.com/user/...',
        '分析账号',
        async (link) => {
            addUserBubble(link);
            await startLoadingProgress('正在分析你的账号...');
            
            // 显示账号诊断报告
            addResultCard(
                '账号诊断报告',
                [
                    { label: '粉丝数', value: '12.5K' },
                    { label: '平均点赞', value: '2.3K' },
                    { label: '互动率', value: '18.5%' },
                    { label: '账号等级', value: '⭐⭐⭐⭐' }
                ],
                [
                    '增加内容更新频率，保持粉丝活跃度',
                    '优化笔记封面和标题，提高点击率',
                    '与粉丝互动，回复评论和私信',
                    '分析热门笔记特征，调整内容方向'
                ]
            );
        }
    );
}

function startNoteAnalysis() {
    state.analysisType = 'note';
    addNoteSourceCard((noteType) => {
        state.noteType = noteType;
        addUserBubble(noteType === 'published' ? '已发布' : '草稿箱');

        // 显示笔记列表（图片版）
        setTimeout(() => {
            const notes = [
                {
                    image: 'http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/7f70e896-033a-480b-96c5-1ce0c6d5f2dc.jpg?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094090318&Signature=zK%2FEeGa3NyGIx1fyMSK1ysFU7dw%3D',
                    title: '程序员vlog｜一上午能做多少事'
                },
                {
                    image: 'http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/339b8f5c-e9cf-4f31-bec8-9bba26323a0f.jpg?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094090318&Signature=zQCHVRiMrnmOo6L40%2FDpTZ37ugQ%3D',
                    title: '程序员vlog｜午休+下班健身'
                },
                {
                    image: 'http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/c1e3f6a0-5cb6-4b14-8329-1dcd8cc53ed4.jpg?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094090319&Signature=lmH76%2ByOzdVmCVOVGWihnVIp2Zs%3D',
                    title: '程序员vlog｜2026的Big Moment'
                },
                {
                    image: 'http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/68421886-f1a1-484c-bdab-53c1bbf3bca1.jpg?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094090319&Signature=DdHZJNaK5WcIuzJ0G1ER22Wfvi4%3D',
                    title: '程序员vlog｜上班前2小时'
                },
                {
                    image: 'http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/5953cffc-e25a-4e42-aacb-d4d552740094.jpg?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094090319&Signature=vHKQw1GWKtMH7erL6u9yLeOp3QA%3D',
                    title: '沉浸式飞行｜5h怎么摄入5000卡'
                },
                {
                    image: 'http://ros-cn-sh-prod.devops.xiaohongshu.com/codewiz/codewiz-image/0a5bbc23-efe1-452c-8941-1def9c1c7100.jpg?AWSAccessKeyId=3tHokX1P9HAYoBNyRoL8VUZF588sXh2l&Expires=2094090319&Signature=gtbG44maEbe%2F8dLTVWDlFdn2MpA%3D',
                    title: '西装定制Vlog｜战袍+2'
                }
            ];
            addNoteListCard(notes, noteType);
        }, 300);
    });
}

// 「请给我你 [已发布] 或 [草稿箱] 中的笔记」对话卡（胶囊链接版）
function addNoteSourceCard(callback) {
    const card = document.createElement('div');
    card.className = 'system-card';
    const idPub = 'pill-pub-' + Date.now();
    const idDraft = 'pill-draft-' + Date.now();
    card.innerHTML = `
        <div class="system-card-content note-source-card">
            请给我你
            <button class="pill-link" id="${idPub}" type="button">已发布</button>
            或
            <button class="pill-link" id="${idDraft}" type="button">草稿箱</button>
            中的笔记
        </div>
    `;
    elements.chatContainer.appendChild(card);
    document.getElementById(idPub).addEventListener('click', () => callback('published'));
    document.getElementById(idDraft).addEventListener('click', () => callback('draft'));
    scrollToBottom();
}

window.confirmNoteSelection = async () => {
    if (!state.selectedNote) {
        alert('请选择一篇笔记');
        return;
    }
    
    addUserBubble(state.selectedNote.title);
    await startLoadingProgress('正在分析笔记...');
    
    // 显示笔记诊断结果（封面动态来自上一步选中的笔记）
    addNoteAnalysisCard(state.selectedNote);
};

// 笔记分析结果卡（封面 + 得分进度条 + 三维度 + 导出按钮）
function addNoteAnalysisCard(note) {
    const score = 85; // 综合得分（demo 写死）
    const dims = [
        { name: '封面', desc: '构图清爽，主体突出，视觉吸引力强' },
        { name: '标题', desc: '关键词精准，悬念感强，引发点击' },
        { name: '文案', desc: '叙事完整，但段落较长，建议拆短句' }
    ];

    const wrap = document.createElement('div');
    wrap.className = 'note-result-wrap';
    wrap.innerHTML = `
        <div class="note-result-card">
            <div class="note-result-top">
                <div class="note-result-cover">
                    <img src="${note.image}" alt="${escapeHtml(note.title)}">
                </div>
                <div class="note-result-score">
                    <div class="note-score-label">综合得分</div>
                    <div class="note-score-bar">
                        <div class="note-score-fill" style="width: ${score}%"></div>
                        <div class="note-score-num">${score}<span class="note-score-unit">分</span></div>
                    </div>
                </div>
            </div>

            <div class="note-result-divider"></div>

            <div class="note-dim-list">
                ${dims.map(d => `
                    <div class="note-dim-row">
                        <div class="note-dim-text">
                            <div class="note-dim-name">${d.name}</div>
                            <div class="note-dim-desc">${d.desc}</div>
                        </div>
                    </div>
                `).join('')}
            </div>

            <button class="note-export-btn" onclick="alert('敬请期待')" type="button">
                <span class="note-export-icon">📄</span>导出 word
            </button>
        </div>
    `;
    elements.chatContainer.appendChild(wrap);
    scrollToBottom();
}

function resetConversation() {
    state.conversationStep = 0;
    state.selectedNote = null;
    state.noteType = null;
    state.analysisType = null;
    
    // 清空聊天记录
    elements.chatContainer.innerHTML = `
        <div class="welcome-section">
            <div class="moon-icon">🌙</div>
            <p class="welcome-text">你好，我是你的账号陪跑助手</p>
        </div>
    `;
    
    elements.userInput.value = '';
    elements.userInput.focus();
}

// 事件监听
elements.sendBtn.addEventListener('click', handleUserInput);
elements.userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleUserInput();
    }
});

// 自动开场动画：模拟用户先发起提问 → AI 接入杰瑞Chang → 弹出专家介绍卡
async function boot() {
    await wait(500);

    // 1. 模拟用户气泡
    addUserBubble('我最近账号数据不佳，你帮我分析一下');
    state.currentQuestion = '我最近账号数据不佳，你帮我分析一下';

    // 2. 显示 AI 打字动画
    await wait(700);
    showTyping();
    await wait(900);
    hideTyping();

    // 3. AI 过渡话术（接入杰瑞Chang）
    addSystemCard('想清楚看到自己账号的问题？先摸清现状，决策才有把握。我帮你接入<strong>杰瑞Chang</strong>的账号运营经验包，让他来为你做专业的账号分析。');

    // 4. 再次显示打字动画
    await wait(500);
    showTyping();
    await wait(900);
    hideTyping();

    // 5. 弹出杰瑞Chang介绍卡（仅头像 + 名字 + 介绍）
    addExpertCard();

    // 6. 再次「打字中」后，单独弹出服务说明 + 账号/笔记分析按钮卡
    await wait(500);
    showTyping();
    await wait(900);
    hideTyping();
    addServiceCard();

    state.conversationStep = 3;
}

// 页面加载完成
document.addEventListener('DOMContentLoaded', () => {
    elements.userInput.focus();
    boot();
});
