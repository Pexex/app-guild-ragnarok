// =====================================================================
// App da Guild - Personagens e Grupos (Supabase + GitHub Pages)
// =====================================================================

const CFG = window.APP_CONFIG || {};
const configurado = CFG.SUPABASE_URL && !CFG.SUPABASE_URL.includes('SEU-PROJETO')
    && CFG.SUPABASE_ANON_KEY && !CFG.SUPABASE_ANON_KEY.includes('COLE_AQUI');
const sb = configurado ? supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

// --- ESTADO ---
const estado = {
    usuario: null,     // auth user
    perfil: null,      // linha de perfis do usuário logado
    perfis: [],
    personagens: [],
    grupos: [],
    membros: [],       // grupo_membros
    abaAtual: 'personagens',
    grupoEscolhendo: null,
};

// --- CLASSES ---
const CLASSES = {
    'Aprendizes': ['Aprendiz', 'Superaprendiz', 'Superaprendiz EX', 'Hiperaprendiz'],
    'Espadachins': ['Espadachim', 'Cavaleiro', 'Lorde', 'Cavaleiro Rúnico', 'Cavaleiro Draconiano', 'Templário', 'Paladino', 'Guardião Real', 'Guardião Imperial'],
    'Magos': ['Mago', 'Bruxo', 'Arquimago', 'Arcano', 'Magus', 'Sábio', 'Professor', 'Feiticeiro', 'Elementalista'],
    'Arqueiros': ['Arqueiro', 'Caçador', 'Atirador de Elite', 'Sentinela', 'Falcão do Vento', 'Bardo', 'Menestrel', 'Trovador', 'Maestro', 'Odalisca', 'Cigana', 'Musa', 'Diva'],
    'Noviços': ['Noviço', 'Sacerdote', 'Sumo Sacerdote', 'Arcebispo', 'Cardeal', 'Monge', 'Mestre', 'Shura', 'Inquisidor'],
    'Mercadores': ['Mercador', 'Ferreiro', 'Mestre-Ferreiro', 'Mecânico', 'Engenheiro', 'Alquimista', 'Criador', 'Bioquímico', 'Cientista'],
    'Gatunos': ['Gatuno', 'Mercenário', 'Algoz', 'Sicário', 'Executor', 'Arruaceiro', 'Desordeiro', 'Renegado', 'Mandraque'],
    'Expandidas': ['Taekwon', 'Mestre Taekwon', 'Mestre Estelar', 'Mestre Celestial', 'Espiritualista', 'Ceifador de Almas', 'Asceta das Almas', 'Justiceiro', 'Insurgente', 'Guerrilheiro', 'Ninja', 'Kagerou', 'Oboro', 'Shinkiro', 'Shiranui'],
    'Doram': ['Invocador (Físico)', 'Invocador (Mágico)', 'Invocador (Suporte)', 'Animista'],
    'Druidas (ainda não está no LATAM)': ['Druida', 'Karno', 'Alitea'],
};

const INSTANCIAS = [
    'Vila dos Porings', 'Torre Sem Fim', 'Santuário Selado', 'Memórias de Sarah', 'Torneio de Magia',
    'Palácio das Mágoas', 'Caverna do Polvo', 'Base Militar', 'Fábrica de Brinquedos do Terror',
    'Pesadelo Musical', 'Ataque ao Navio Voador', 'Sussurro Sombrio (OGH)', 'Torre do Demônio',
    'Crise de Charleston', 'EDDA: Queda de Glast Heim', 'Ninho da Verme Rosto', 'A Última Sala',
    'Laboratório Central', 'Ninho do Nidhogg', 'Sarah e Fenrir', 'Ilha Bios', 'Caverna de Morse',
    'Templo do Demônio Rei', 'Sala da Consciência', 'Sussurro Sombrio (OGH Hard)',
    'Torneio de Magia (Avançado)', 'Laboratório de Werner', 'EDDA: Somatologia', 'Tumba da Honra (Biolab)',
    'Guerra do Emperium (WoE)', 'Farm / Upar',
];

const DIFERENCA_MAX_SHARE = 15;

// --- UTILITÁRIOS ---
function esc(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mostrarToast(mensagem, tipo = 'success') {
    const container = document.getElementById('toast-container');
    const cores = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-indigo-600' };
    const icones = { success: 'fa-check-circle', error: 'fa-circle-exclamation', info: 'fa-circle-info' };
    const el = document.createElement('div');
    el.className = `${cores[tipo] || cores.info} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-sm toast-enter max-w-sm`;
    el.innerHTML = `<i class="fa-solid ${icones[tipo] || icones.info}"></i><span></span>`;
    el.querySelector('span').textContent = mensagem;
    container.appendChild(el);
    setTimeout(() => {
        el.classList.replace('toast-enter', 'toast-leave');
        setTimeout(() => el.remove(), 300);
    }, 3500);
}

let resolverConfirmacao = null;
function confirmar(texto) {
    document.getElementById('confirmar-texto').textContent = texto;
    abrirModal('modal-confirmar');
    return new Promise(res => { resolverConfirmacao = res; });
}
function responderConfirmacao(sim) {
    fecharModal('modal-confirmar');
    if (resolverConfirmacao) resolverConfirmacao(sim);
    resolverConfirmacao = null;
}

function abrirModal(id) { document.getElementById(id).classList.remove('hidden'); }
function fecharModal(id) {
    document.getElementById(id).classList.add('hidden');
    if (id === 'modal-escolher') estado.grupoEscolhendo = null;
}

function traduzirErro(error) {
    const msg = error?.message || String(error);
    if (msg.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.';
    if (msg.includes('User already registered')) return 'Esse e-mail já tem conta. Use "Entrar".';
    if (msg.includes('Email not confirmed')) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).';
    if (msg.includes('row-level security')) return 'Você não tem permissão para isso (sua conta já foi aprovada?).';
    if (msg.includes('Password should be')) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (msg.includes('Grupo cheio')) return msg;
    if (msg.includes('rate limit')) return 'Muitas tentativas. Espere um pouco e tente de novo.';
    return msg;
}

// --- PERMISSÕES (espelham o RLS do banco; a regra de verdade está no Supabase) ---
const ehAdmin = () => estado.perfil?.papel === 'admin';
const ehAprovado = () => !!estado.perfil && (estado.perfil.aprovado || ehAdmin());
const podeEditarChar = c => ehAprovado() && (c.dono === estado.usuario?.id || ehAdmin());
const podeEditarGrupo = g => ehAprovado() && (g.criado_por === estado.usuario?.id || ehAdmin());

// --- IMAGENS DE CLASSE (mesma lógica do app-controle-ragnarok) ---
const mapaSprite = {
    'Superaprendiz': 'super_aprendiz', 'Superaprendiz EX': 'super_aprendiz_expandido',
    'Arquimago': 'arquimago_cl_4', 'Atirador de Elite': 'atiradores_de_elite', 'Mestre-Ferreiro': 'ferreiro',
    'Algoz': 'algoz_das_sombras', 'Noviço': 'novicos', 'Sicário': 'sicarios',
    'Invocador (Físico)': 'invocador', 'Invocador (Mágico)': 'invocador', 'Invocador (Suporte)': 'invocador',
};
const mapaEmblema = {
    'Superaprendiz': 'super_aprendiz', 'Superaprendiz EX': 'super_aprendiz_expandido',
    'Paladino': 'paladinos', 'Arquimago': 'arquimago_cl_4', 'Professor': 'professores', 'Atirador de Elite': 'atiradores_de_elite',
    'Menestrel': 'menestréis', 'Cigana': 'ciganas', 'Sumo Sacerdote': 'sumo_sacerdotes', 'Mestre': 'mestres',
    'Mestre-Ferreiro': 'mestres_ferreiros', 'Criador': 'criadores', 'Algoz': 'algoz_das_sombras', 'Desordeiro': 'desordeiros',
    'Lorde': 'lordes', 'Taekwon': 'taekwons', 'Mestre Taekwon': 'mestres_taekwons', 'Mestre Estelar': 'mestres_estelares',
    'Noviço': 'novico', 'Sicário': 'sicario', 'Ninja': 'ninjas', 'Justiceiro': 'justiceiros', 'Insurgente': 'insurgentes',
    'Espiritualista': 'espiritualistas', 'Ceifador de Almas': 'ceifadores_de_almas', 'Mercenário': 'mercenários',
    'Mago': 'magos', 'Odalisca': 'odalisca',
    'Invocador (Físico)': 'invocadores', 'Invocador (Mágico)': 'invocadores', 'Invocador (Suporte)': 'invocadores',
};

function sanitizarNomeArquivo(nome) {
    return nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

function coresClasse(classe) {
    const n = classe.toLowerCase();
    if (n.includes('aprendiz')) return { bg: 'e2e8f0', text: '475569', tw: 'bg-gray-100 text-gray-700 border-gray-300' };
    if (n.match(/espadachim|cavaleiro|templário|guardião|lorde|paladino/)) return { bg: 'fca5a5', text: '7f1d1d', tw: 'bg-red-100 text-red-700 border-red-300' };
    if (n.match(/mago|bruxo|arcano|sábio|feiticeiro|arquimago|elementalista|professor/)) return { bg: '93c5fd', text: '1e3a8a', tw: 'bg-blue-100 text-blue-700 border-blue-300' };
    if (n.match(/arqueiro|caçador|sentinela|bardo|odalisca|musa|trovador|menestrel|cigana|atirador|falcão|maestro|diva/)) return { bg: '86efac', text: '14532d', tw: 'bg-green-100 text-green-700 border-green-300' };
    if (n.match(/noviço|sacerdote|arcebispo|monge|shura|cardeal|inquisidor|mestre$/)) return { bg: '5eead4', text: '134e4a', tw: 'bg-teal-100 text-teal-700 border-teal-300' };
    if (n.match(/mercador|ferreiro|mecânico|alquimista|bioquímico|criador|engenheiro|cientista/)) return { bg: 'fde047', text: '713f12', tw: 'bg-yellow-100 text-yellow-800 border-yellow-300' };
    if (n.match(/gatuno|mercenário|sicário|arruaceiro|renegado|algoz|desordeiro|executor|mandraque/)) return { bg: 'd8b4fe', text: '581c87', tw: 'bg-purple-100 text-purple-700 border-purple-300' };
    if (n.includes('invocador')) return { bg: 'fdba74', text: '7c2d12', tw: 'bg-orange-100 text-orange-800 border-orange-300' };
    return { bg: 'f9a8d4', text: '831843', tw: 'bg-pink-100 text-pink-700 border-pink-300' };
}

function ehSuporte(classe) {
    return ['Sacerdote', 'Arcebispo', 'Cardeal', 'Bardo', 'Odalisca', 'Menestrel', 'Cigana', 'Trovador', 'Musa',
        'Maestro', 'Diva', 'Espiritualista', 'Ceifador de Almas', 'Asceta das Almas', 'Invocador (Suporte)'].some(s => classe.includes(s));
}

function candidatosSprite(classe, genero) {
    const g = (genero || 'M').toLowerCase();
    let bases = [mapaSprite[classe], sanitizarNomeArquivo(classe)];
    const s = sanitizarNomeArquivo(classe);
    if (!s.endsWith('s')) bases.push(s + 's');
    bases.push(s + '_1');
    if (classe === 'Kagerou' && g === 'f') bases = ['oboro'];
    // Classes de um gênero só: sempre usam o sprite que existe
    const unico = { 'Oboro': 'f', 'Shiranui': 'f', 'Shinkiro': 'm', 'Odalisca': 'f' };
    const gf = unico[classe] || (classe === 'Kagerou' && g === 'f' ? 'f' : g);
    const lista = [...new Set(bases.filter(Boolean))];
    const outro = gf === 'm' ? 'f' : 'm';
    // Se não existir o sprite do gênero escolhido (classes de um gênero só), cai no do outro
    return [...lista.map(b => `img/${b}_${gf}.png`), ...lista.map(b => `img/${b}_${outro}.png`)];
}

function candidatosEmblema(classe) {
    const s = sanitizarNomeArquivo(classe);
    const bases = [mapaEmblema[classe], s, s.endsWith('s') ? null : s + 's'];
    return [...new Set(bases.filter(Boolean))].map(b => `img/emblema_${b}.png`);
}

function fallbackSprite(classe, genero) {
    const c = coresClasse(classe);
    return `https://placehold.co/150x250/${c.bg}/${c.text}?text=${encodeURIComponent(classe + '\n\n' + (genero === 'F' ? '♀' : '♂'))}`;
}
function fallbackEmblema(classe) {
    const c = coresClasse(classe);
    return `https://placehold.co/28x28/${c.bg}/${c.text}?text=${encodeURIComponent(classe.substring(0, 2).toUpperCase())}`;
}

function imgTag(candidatos, fallback, classe, cls) {
    return `<img src="${esc(candidatos[0])}" data-alt="${esc(candidatos.join('|'))}" data-fallback="${esc(fallback)}" alt="${esc(classe)}" class="${cls}" onerror="trocarImagem(this)" loading="lazy">`;
}

function trocarImagem(el) {
    const lista = (el.dataset.alt || '').split('|').filter(Boolean);
    const idx = parseInt(el.dataset.idx || '0') + 1;
    if (idx < lista.length) {
        el.dataset.idx = idx;
        el.src = lista[idx];
    } else {
        el.onerror = null;
        if (el.dataset.fallback) el.src = el.dataset.fallback;
    }
}

function preencherSelectClasses(select, comTodas) {
    let html = comTodas ? '<option value="">Todas as classes</option>' : '';
    for (const [grupo, lista] of Object.entries(CLASSES)) {
        html += `<optgroup label="${esc(grupo)}">${lista.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</optgroup>`;
    }
    select.innerHTML = html;
}

// --- NAVEGAÇÃO ---
function mudarAba(aba) {
    estado.abaAtual = aba;
    document.querySelectorAll('.aba-conteudo').forEach(el => el.classList.add('hidden'));
    document.getElementById('aba-' + aba).classList.remove('hidden');
    ['personagens', 'grupos', 'membros'].forEach(a => {
        const b = document.getElementById('tab-' + a);
        if (a === aba) {
            b.classList.add('tab-active');
            b.classList.remove('text-slate-500');
        } else {
            b.classList.remove('tab-active');
            b.classList.add('text-slate-500');
        }
    });
}

// --- AUTENTICAÇÃO ---
let modoAuth = 'login';
function abrirLogin(modo = 'login') {
    mudarModoAuth(modo);
    document.getElementById('auth-erro').classList.add('hidden');
    abrirModal('modal-auth');
    setTimeout(() => document.getElementById(modo === 'cadastro' ? 'auth-nick' : 'auth-email').focus(), 50);
}

function mudarModoAuth(modo) {
    modoAuth = modo;
    const cadastro = modo === 'cadastro';
    document.getElementById('campo-nick').classList.toggle('hidden', !cadastro);
    document.getElementById('auth-nick').required = cadastro;
    document.getElementById('auth-senha').autocomplete = cadastro ? 'new-password' : 'current-password';
    document.getElementById('auth-submit').textContent = cadastro ? 'Criar conta' : 'Entrar';
    const tl = document.getElementById('auth-tab-login'), tc = document.getElementById('auth-tab-cadastro');
    tl.className = 'flex-1 py-3 ' + (cadastro ? 'text-slate-500' : 'font-semibold tab-active');
    tc.className = 'flex-1 py-3 ' + (cadastro ? 'font-semibold tab-active' : 'text-slate-500');
}

async function enviarAuth(ev) {
    ev.preventDefault();
    const email = document.getElementById('auth-email').value.trim();
    const senha = document.getElementById('auth-senha').value;
    const nick = document.getElementById('auth-nick').value.trim();
    const erroEl = document.getElementById('auth-erro');
    const botao = document.getElementById('auth-submit');
    erroEl.classList.add('hidden');
    botao.disabled = true;
    try {
        if (modoAuth === 'cadastro') {
            if (nick.length < 2) throw new Error('O nick precisa ter pelo menos 2 letras.');
            const { data, error } = await sb.auth.signUp({
                email, password: senha,
                options: { data: { nick }, emailRedirectTo: location.origin + location.pathname },
            });
            if (error) throw error;
            fecharModal('modal-auth');
            if (!data.session) {
                mostrarToast('Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.', 'info');
            } else {
                mostrarToast('Conta criada! Aguarde um admin aprovar.', 'info');
            }
        } else {
            const { error } = await sb.auth.signInWithPassword({ email, password: senha });
            if (error) throw error;
            fecharModal('modal-auth');
            mostrarToast('Bem-vindo de volta!');
        }
    } catch (e) {
        erroEl.textContent = traduzirErro(e);
        erroEl.classList.remove('hidden');
    } finally {
        botao.disabled = false;
    }
}

async function sair() {
    await sb.auth.signOut();
    mostrarToast('Você saiu.', 'info');
}

async function editarMeuNick() {
    const atual = estado.perfil?.nick || '';
    const novo = prompt('Seu nick na guild:', atual);
    if (!novo || novo.trim() === atual) return;
    const { error } = await sb.from('perfis').update({ nick: novo.trim() }).eq('id', estado.usuario.id);
    if (error) return mostrarToast(traduzirErro(error), 'error');
    mostrarToast('Nick atualizado.');
    carregarTudo();
}

function renderizarUsuario() {
    const area = document.getElementById('area-usuario');
    if (!configurado) { area.innerHTML = ''; return; }
    if (!estado.usuario) {
        area.innerHTML = `
            <button onclick="abrirLogin('login')" class="bg-indigo-500 hover:bg-indigo-400 px-3 py-1.5 rounded transition-colors"><i class="fa-solid fa-right-to-bracket"></i> Entrar</button>
            <button onclick="abrirLogin('cadastro')" class="bg-white text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded font-semibold transition-colors">Criar conta</button>`;
        return;
    }
    const nick = estado.perfil?.nick || estado.usuario.email;
    const selo = ehAdmin() ? '<span class="text-[10px] bg-yellow-400 text-yellow-900 font-bold px-1.5 rounded">ADMIN</span>'
        : (ehAprovado() ? '' : '<span class="text-[10px] bg-white/20 font-bold px-1.5 rounded">PENDENTE</span>');
    area.innerHTML = `
        <button onclick="editarMeuNick()" class="flex items-center gap-2 hover:bg-indigo-500 px-2 py-1 rounded" title="Alterar nick">
            <i class="fa-solid fa-circle-user text-lg"></i><span class="hidden sm:inline font-medium">${esc(nick)}</span>${selo}
        </button>
        <button onclick="sair()" class="bg-indigo-500 hover:bg-indigo-400 px-3 py-1.5 rounded transition-colors" title="Sair"><i class="fa-solid fa-right-from-bracket"></i></button>`;
}

// --- CARREGAR DADOS ---
async function carregarTudo(avisar = false) {
    if (!sb) return;
    const [perfis, chars, grupos, membros] = await Promise.all([
        sb.from('perfis').select('id,nick,papel,aprovado,criado_em').order('nick'),
        sb.from('personagens').select('*').order('level', { ascending: false }),
        sb.from('grupos').select('*').order('data_hora', { ascending: true, nullsFirst: false }).order('criado_em', { ascending: false }),
        sb.from('grupo_membros').select('*').order('posicao'),
    ]);
    const erro = perfis.error || chars.error || grupos.error || membros.error;
    if (erro) {
        mostrarToast('Erro ao carregar dados: ' + traduzirErro(erro), 'error');
        return;
    }
    estado.perfis = perfis.data;
    estado.personagens = chars.data;
    estado.grupos = grupos.data;
    estado.membros = membros.data;
    estado.perfil = estado.usuario ? estado.perfis.find(p => p.id === estado.usuario.id) || null : null;
    renderizarTudo();
    if (avisar) mostrarToast('Dados atualizados.', 'info');
}

function renderizarTudo() {
    renderizarUsuario();
    const logado = !!estado.usuario;
    document.getElementById('aviso-pendente').classList.toggle('hidden', !logado || !estado.perfil || ehAprovado());
    document.getElementById('tab-membros').classList.toggle('hidden', !ehAdmin());
    if (!ehAdmin() && estado.abaAtual === 'membros') mudarAba('personagens');
    renderizarPersonagens();
    renderizarGrupos();
    if (ehAdmin()) renderizarMembros();
    if (estado.grupoEscolhendo) renderizarEscolha();
}

const nickDe = id => estado.perfis.find(p => p.id === id)?.nick || '(ex-membro)';
const charPorId = id => estado.personagens.find(c => c.id === id);

// --- PERSONAGENS ---
function textoBuscaChar(c) {
    return `${c.nome} ${c.classe} ${nickDe(c.dono)}`.toLowerCase();
}

function cardPersonagem(c) {
    const editavel = podeEditarChar(c);
    const iconeGen = c.genero === 'F' ? '<i class="fa-solid fa-venus text-pink-500 ml-1 text-xs"></i>' : '<i class="fa-solid fa-mars text-blue-500 ml-1 text-xs"></i>';
    const qtdGrupos = estado.membros.filter(m => m.personagem_id === c.id).length;
    const controles = editavel ? `
        <div class="bg-slate-50 p-2 border-t border-slate-200 space-y-1.5">
            ${['base', 'job'].map(tipo => `
            <div class="flex justify-between items-center">
                <span class="text-slate-500 font-bold text-[9px] uppercase">Lv. ${tipo === 'base' ? 'Base' : 'Job'}</span>
                <div class="flex items-center bg-white rounded border border-slate-300 shadow-inner">
                    <button onclick="alterarNivel('${c.id}', -1, '${tipo}')" class="w-6 h-5 flex items-center justify-center hover:bg-slate-100 text-slate-500 font-bold">-</button>
                    <span class="w-8 text-center font-bold text-slate-700 text-[10px]">${tipo === 'base' ? c.level : c.job_level}</span>
                    <button onclick="alterarNivel('${c.id}', 1, '${tipo}')" class="w-6 h-5 flex items-center justify-center hover:bg-slate-100 text-slate-500 font-bold">+</button>
                </div>
            </div>`).join('')}
            <div class="flex gap-1 pt-1">
                <button onclick="abrirModalPersonagem('${c.id}')" class="flex-1 bg-white border border-slate-300 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 text-slate-600 text-[10px] font-bold py-1 rounded transition-colors shadow-sm flex items-center justify-center gap-1"><i class="fa-solid fa-pen"></i> Editar</button>
                <button onclick="removerPersonagem('${c.id}')" class="px-2.5 bg-white border border-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-300 text-slate-600 text-[10px] font-bold py-1 rounded transition-colors shadow-sm" title="Excluir"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>` : `
        <div class="bg-slate-50 p-2 border-t border-slate-200 flex justify-around text-center">
            <div><span class="block text-slate-500 font-bold text-[9px] uppercase">Lv. Base</span><span class="font-bold text-slate-700 text-sm">${c.level}</span></div>
            <div><span class="block text-slate-500 font-bold text-[9px] uppercase">Lv. Job</span><span class="font-bold text-slate-700 text-sm">${c.job_level}</span></div>
        </div>`;

    return `
    <div class="relative bg-white border-2 border-indigo-100 rounded-lg shadow-sm hover:shadow-md hover:border-indigo-300 transition-all group flex flex-col ${editavel ? 'h-[340px]' : 'h-[300px]'} overflow-hidden">
        <div class="absolute top-3 left-3 z-20 flex flex-col gap-1 items-start">
            ${ehSuporte(c.classe) ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-100 text-teal-700 border border-teal-200 shadow-sm">Suporte</span>' : ''}
            ${qtdGrupos ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700 border border-indigo-200 shadow-sm" title="Está em ${qtdGrupos} grupo(s)"><i class="fa-solid fa-layer-group"></i> ${qtdGrupos}</span>` : ''}
        </div>
        <div class="absolute top-3 right-3 z-20">
            <div class="bg-white border border-slate-300 w-7 h-7 rounded flex items-center justify-center shadow-sm" title="${esc(c.classe)}">
                ${imgTag(candidatosEmblema(c.classe), fallbackEmblema(c.classe), c.classe, 'w-6 h-6 object-contain rounded-sm')}
            </div>
        </div>
        <div class="flex-1 flex items-center justify-center p-4 pt-12 bg-slate-100 min-h-[150px]" ${c.observacao ? `title="${esc(c.observacao)}"` : ''}>
            ${imgTag(candidatosSprite(c.classe, c.genero), fallbackSprite(c.classe, c.genero), c.classe, 'max-h-full max-w-full object-contain')}
        </div>
        <div class="text-center text-[10px] font-semibold text-slate-500 bg-slate-100 pb-1 truncate px-1">${esc(c.classe)}</div>
        ${controles}
        <div class="bg-[#e2e8f0] text-[#1e293b] font-bold text-center py-2 text-sm border-t border-[#cbd5e1] truncate px-1 shadow-inner group-hover:bg-[#dbeafe] group-hover:text-indigo-800 transition-colors flex items-center justify-center gap-1">
            <span class="truncate">${esc(c.nome)}</span> ${iconeGen}
        </div>
    </div>`;
}

function renderizarPersonagens() {
    const container = document.getElementById('lista-jogadores');
    const busca = document.getElementById('busca-chars').value.trim().toLowerCase();
    const classe = document.getElementById('filtro-classe-chars').value;
    const soMeus = document.getElementById('so-meus').checked;

    document.getElementById('btn-novo-char').classList.toggle('hidden', !ehAprovado());
    document.getElementById('so-meus').parentElement.classList.toggle('hidden', !estado.usuario);
    document.getElementById('contador-chars').textContent = estado.personagens.length;
    document.getElementById('contador-jogadores').textContent = new Set(estado.personagens.map(c => c.dono)).size;

    if (!configurado) { container.innerHTML = ''; return; }

    const filtrados = estado.personagens.filter(c =>
        (!busca || textoBuscaChar(c).includes(busca)) &&
        (!classe || c.classe === classe) &&
        (!soMeus || c.dono === estado.usuario?.id));

    // Agrupa por jogador; o usuário logado aparece primeiro
    const porDono = new Map();
    filtrados.forEach(c => { if (!porDono.has(c.dono)) porDono.set(c.dono, []); porDono.get(c.dono).push(c); });
    if (ehAprovado() && !busca && !classe && !porDono.has(estado.usuario.id)) porDono.set(estado.usuario.id, []);
    const donos = [...porDono.keys()].sort((a, b) => {
        if (a === estado.usuario?.id) return -1;
        if (b === estado.usuario?.id) return 1;
        return nickDe(a).localeCompare(nickDe(b));
    });

    if (donos.length === 0) {
        container.innerHTML = `
            <div class="flex flex-col items-center justify-center p-10 bg-white/50 border border-dashed border-slate-400 rounded-xl">
                <i class="fa-solid fa-ghost text-4xl text-slate-400 mb-3"></i>
                <p class="text-sm text-slate-600 font-medium">${estado.personagens.length ? 'Nenhum personagem encontrado com esse filtro.' : 'Nenhum personagem cadastrado ainda. Só um milagre mesmo.'}</p>
                ${!estado.usuario ? '<p class="text-xs text-slate-500 mt-1">Entre ou crie uma conta para cadastrar os seus.</p>' : ''}
            </div>`;
        return;
    }

    container.innerHTML = donos.map(dono => {
        const chars = porDono.get(dono);
        const meu = dono === estado.usuario?.id;
        const slotNovo = meu && ehAprovado() ? `
            <div onclick="abrirModalPersonagem()" class="relative bg-[#e9ecef] border-2 border-transparent rounded-lg shadow-sm flex flex-col h-[340px] hover:border-indigo-400 hover:shadow-md cursor-pointer transition-all group overflow-hidden">
                <div class="flex-1 flex flex-col items-center justify-center bg-gradient-to-b from-[#eef2f6] to-[#e2e8f0]">
                    <div class="w-16 h-16 rounded-full border-2 border-[#cbd5e1] flex items-center justify-center text-[#94a3b8] bg-[#f8fafc] group-hover:bg-indigo-50 group-hover:text-indigo-400 group-hover:border-indigo-300 transition-all shadow-inner">
                        <i class="fa-solid fa-plus text-2xl"></i>
                    </div>
                </div>
                <div class="bg-[#cbd5e1] text-[#64748b] font-bold text-center py-2 text-sm border-t border-[#94a3b8] tracking-widest group-hover:bg-indigo-200 group-hover:text-indigo-700 transition-colors shadow-inner">NOVO</div>
            </div>` : '';
        const media = chars.length ? Math.round(chars.reduce((s, c) => s + c.level, 0) / chars.length) : 0;
        return `
        <div class="border ${meu ? 'border-indigo-300 ring-2 ring-indigo-200' : 'border-blue-200'} rounded-xl p-5 shadow-md bg-white/80 backdrop-blur-sm">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 border-b border-blue-200 pb-4 gap-2">
                <div>
                    <h3 class="font-bold text-xl text-slate-700 flex items-center gap-2">
                        <i class="fa-solid fa-user ${meu ? 'text-indigo-600' : 'text-indigo-400'}"></i> ${esc(nickDe(dono))}
                        ${meu ? '<span class="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">você</span>' : ''}
                    </h3>
                    <span class="text-sm text-slate-500 font-medium">${chars.length} personagem(ns)${chars.length ? ` · média Lv ${media}` : ''}</span>
                </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                ${chars.map(cardPersonagem).join('')}
                ${slotNovo}
            </div>
        </div>`;
    }).join('');
}

function abrirModalPersonagem(id = null) {
    if (!ehAprovado()) return abrirLogin();
    const c = id ? charPorId(id) : null;
    document.getElementById('titulo-modal-personagem').innerHTML =
        `<i class="fa-solid ${c ? 'fa-user-pen' : 'fa-user-plus'} text-indigo-500"></i> ${c ? 'Editar Personagem' : 'Novo Personagem'}`;
    document.getElementById('char-id').value = c?.id || '';
    document.getElementById('char-nome').value = c?.nome || '';
    document.getElementById('char-classe').value = c?.classe || 'Aprendiz';
    document.getElementById('char-genero').value = c?.genero || 'M';
    document.getElementById('char-level').value = c?.level || 1;
    document.getElementById('char-job').value = c?.job_level || 1;
    document.getElementById('char-obs').value = c?.observacao || '';
    atualizarPreview();
    abrirModal('modal-personagem');
    setTimeout(() => document.getElementById('char-nome').focus(), 50);
}

function atualizarPreview() {
    const classe = document.getElementById('char-classe').value;
    const genero = document.getElementById('char-genero').value;
    const nome = document.getElementById('char-nome').value.trim();
    const sprite = document.getElementById('preview-sprite');
    const emblema = document.getElementById('preview-emblema');
    const cs = candidatosSprite(classe, genero), ce = candidatosEmblema(classe);
    sprite.dataset.alt = cs.join('|'); sprite.dataset.idx = '0'; sprite.dataset.fallback = fallbackSprite(classe, genero);
    sprite.onerror = () => trocarImagem(sprite); sprite.src = cs[0];
    emblema.dataset.alt = ce.join('|'); emblema.dataset.idx = '0'; emblema.dataset.fallback = fallbackEmblema(classe);
    emblema.onerror = () => trocarImagem(emblema); emblema.src = ce[0];
    document.getElementById('preview-nome').textContent = nome || 'NOME';
}

async function salvarPersonagem(ev) {
    ev.preventDefault();
    const id = document.getElementById('char-id').value;
    const dados = {
        nome: document.getElementById('char-nome').value.trim(),
        classe: document.getElementById('char-classe').value,
        genero: document.getElementById('char-genero').value,
        level: parseInt(document.getElementById('char-level').value) || 1,
        job_level: parseInt(document.getElementById('char-job').value) || 1,
        observacao: document.getElementById('char-obs').value.trim() || null,
    };
    const req = id
        ? sb.from('personagens').update(dados).eq('id', id)
        : sb.from('personagens').insert({ ...dados, dono: estado.usuario.id });
    const { error } = await req;
    if (error) return mostrarToast(traduzirErro(error), 'error');
    fecharModal('modal-personagem');
    mostrarToast(id ? 'Personagem atualizado!' : 'Personagem criado!');
    carregarTudo();
}

const timersNivel = {};
function alterarNivel(id, delta, tipo) {
    const c = charPorId(id);
    if (!c) return;
    const campo = tipo === 'base' ? 'level' : 'job_level';
    const max = tipo === 'base' ? 250 : 80;
    c[campo] = Math.min(max, Math.max(1, c[campo] + delta));
    renderizarPersonagens();
    // Agrupa cliques rápidos em um único envio
    clearTimeout(timersNivel[id + tipo]);
    timersNivel[id + tipo] = setTimeout(async () => {
        const { error } = await sb.from('personagens').update({ [campo]: c[campo] }).eq('id', id);
        if (error) { mostrarToast(traduzirErro(error), 'error'); carregarTudo(); }
        else renderizarGrupos();
    }, 600);
}

async function removerPersonagem(id) {
    const c = charPorId(id);
    if (!c || !(await confirmar(`Excluir o personagem "${c.nome}"? Ele também sai de todos os grupos.`))) return;
    const { error } = await sb.from('personagens').delete().eq('id', id);
    if (error) return mostrarToast(traduzirErro(error), 'error');
    mostrarToast('Personagem excluído.');
    carregarTudo();
}

// --- GRUPOS ---
function membrosDoGrupo(grupoId) {
    return estado.membros.filter(m => m.grupo_id === grupoId)
        .map(m => charPorId(m.personagem_id)).filter(Boolean);
}

function avisosGrupo(chars) {
    const avisos = [];
    if (chars.length >= 2) {
        const lvs = chars.map(c => c.level);
        const dif = Math.max(...lvs) - Math.min(...lvs);
        if (dif > DIFERENCA_MAX_SHARE) avisos.push(`Diferença de level ${dif} (> ${DIFERENCA_MAX_SHARE}): sem share de XP.`);
    }
    const contagem = {};
    chars.forEach(c => { contagem[c.dono] = (contagem[c.dono] || 0) + 1; });
    Object.entries(contagem).filter(([, n]) => n > 1)
        .forEach(([dono, n]) => avisos.push(`${nickDe(dono)} tem ${n} personagens neste grupo.`));
    return avisos;
}

function formatarData(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function renderizarGrupos() {
    const container = document.getElementById('container-grupos');
    document.getElementById('btn-novo-grupo').classList.toggle('hidden', !ehAprovado());
    const filtroSel = document.getElementById('filtro-grupos');
    [...filtroSel.options].forEach(o => { if (o.value === 'meus' || o.value === 'comigo') o.hidden = !estado.usuario; });
    const filtro = filtroSel.value;
    if (!configurado) { container.innerHTML = ''; return; }

    const agora = Date.now() - 6 * 3600 * 1000; // mantém grupos de até 6h atrás em "próximos"
    const meusChars = new Set(estado.personagens.filter(c => c.dono === estado.usuario?.id).map(c => c.id));
    const grupos = estado.grupos.filter(g => {
        if (filtro === 'proximos') return !g.data_hora || new Date(g.data_hora).getTime() >= agora;
        if (filtro === 'meus') return g.criado_por === estado.usuario?.id;
        if (filtro === 'comigo') return estado.membros.some(m => m.grupo_id === g.id && meusChars.has(m.personagem_id));
        return true;
    });

    if (grupos.length === 0) {
        container.innerHTML = `
            <div class="xl:col-span-2 text-center p-10 bg-white rounded-xl shadow-sm border border-slate-100">
                <i class="fa-solid fa-users-slash text-4xl text-slate-300 mb-3"></i>
                <p class="text-slate-500">${ehAprovado() ? 'Nenhum grupo aqui. Clique em "Novo Grupo" para montar uma party.' : 'Nenhum grupo montado ainda.'}</p>
            </div>`;
        return;
    }

    container.innerHTML = grupos.map(g => {
        const chars = membrosDoGrupo(g.id);
        const editavel = podeEditarGrupo(g);
        const avisos = avisosGrupo(chars);
        const suportes = chars.filter(c => ehSuporte(c.classe)).length;
        const lvs = chars.map(c => c.level);
        const faixa = chars.length ? `Lv ${Math.min(...lvs)}–${Math.max(...lvs)}` : '';
        const vagasLivres = Math.max(0, g.tamanho_max - chars.length);

        const linhas = chars.map(c => `
            <div class="flex items-center gap-3 p-2 rounded-lg border ${coresClasse(c.classe).tw} bg-opacity-50">
                <div class="w-9 h-9 bg-white rounded border border-slate-200 flex items-center justify-center shrink-0">
                    ${imgTag(candidatosEmblema(c.classe), fallbackEmblema(c.classe), c.classe, 'w-7 h-7 object-contain')}
                </div>
                <div class="min-w-0 flex-1">
                    <div class="font-bold text-sm text-slate-800 truncate">${esc(c.nome)} ${ehSuporte(c.classe) ? '<i class="fa-solid fa-plus-circle text-teal-600 text-xs" title="Suporte"></i>' : ''}</div>
                    <div class="text-[11px] text-slate-600 truncate">${esc(c.classe)} · Lv ${c.level}/${c.job_level} · <i class="fa-solid fa-user text-[9px]"></i> ${esc(nickDe(c.dono))}</div>
                </div>
                ${editavel ? `<button onclick="removerDoGrupo('${g.id}', '${c.id}')" class="text-slate-400 hover:text-red-600 px-2" title="Tirar do grupo"><i class="fa-solid fa-xmark"></i></button>` : ''}
            </div>`).join('');

        const vagas = Array.from({ length: vagasLivres }, () => editavel
            ? `<button onclick="abrirEscolha('${g.id}')" class="flex items-center justify-center gap-2 p-2 rounded-lg border-2 border-dashed border-slate-300 text-slate-400 hover:border-indigo-400 hover:text-indigo-600 text-sm h-[54px] transition-colors"><i class="fa-solid fa-plus"></i> Vaga livre</button>`
            : `<div class="flex items-center justify-center p-2 rounded-lg border-2 border-dashed border-slate-200 text-slate-300 text-sm h-[54px]">Vaga livre</div>`).join('');

        return `
        <div class="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div class="p-4 border-b bg-slate-50 flex justify-between items-start gap-3">
                <div class="min-w-0">
                    <h3 class="font-bold text-lg text-slate-700 truncate"><i class="fa-solid fa-flag text-indigo-500"></i> ${esc(g.nome)}</h3>
                    <div class="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1 mt-1">
                        ${g.instancia ? `<span><i class="fa-solid fa-dungeon"></i> ${esc(g.instancia)}</span>` : ''}
                        ${g.data_hora ? `<span><i class="fa-regular fa-clock"></i> ${esc(formatarData(g.data_hora))}</span>` : ''}
                        <span><i class="fa-solid fa-users"></i> ${chars.length}/${g.tamanho_max}</span>
                        ${faixa ? `<span><i class="fa-solid fa-chart-simple"></i> ${faixa}</span>` : ''}
                        <span><i class="fa-solid fa-hand-holding-medical"></i> ${suportes} suporte(s)</span>
                        <span><i class="fa-solid fa-user-pen"></i> por ${esc(nickDe(g.criado_por))}</span>
                    </div>
                    ${g.observacao ? `<p class="text-sm text-slate-600 mt-2 whitespace-pre-line">${esc(g.observacao)}</p>` : ''}
                </div>
                <div class="flex gap-1 shrink-0">
                    <button onclick="copiarGrupo('${g.id}')" class="text-slate-400 hover:text-indigo-600 bg-white p-2 rounded-lg shadow-sm border border-slate-200 w-9 h-9" title="Copiar lista para o chat"><i class="fa-regular fa-copy"></i></button>
                    ${editavel ? `
                    <button onclick="abrirModalGrupo('${g.id}')" class="text-slate-400 hover:text-indigo-600 bg-white p-2 rounded-lg shadow-sm border border-slate-200 w-9 h-9" title="Editar grupo"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="removerGrupo('${g.id}')" class="text-slate-400 hover:text-red-500 bg-white p-2 rounded-lg shadow-sm border border-slate-200 w-9 h-9" title="Apagar grupo"><i class="fa-solid fa-trash"></i></button>` : ''}
                </div>
            </div>
            ${avisos.length ? `<div class="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-800 space-y-0.5">${avisos.map(a => `<p><i class="fa-solid fa-triangle-exclamation"></i> ${esc(a)}</p>`).join('')}</div>` : ''}
            <div class="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${linhas}${vagas}
            </div>
        </div>`;
    }).join('');
}

function abrirModalGrupo(id = null) {
    if (!ehAprovado()) return abrirLogin();
    const g = id ? estado.grupos.find(x => x.id === id) : null;
    document.getElementById('titulo-modal-grupo').innerHTML =
        `<i class="fa-solid fa-layer-group text-indigo-500"></i> ${g ? 'Editar Grupo' : 'Novo Grupo'}`;
    document.getElementById('grupo-id').value = g?.id || '';
    document.getElementById('grupo-nome').value = g?.nome || '';
    document.getElementById('grupo-instancia').value = g?.instancia || '';
    document.getElementById('grupo-tamanho').value = g?.tamanho_max || 12;
    document.getElementById('grupo-obs').value = g?.observacao || '';
    let local = '';
    if (g?.data_hora) {
        const d = new Date(g.data_hora);
        local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    document.getElementById('grupo-data').value = local;
    abrirModal('modal-grupo');
    setTimeout(() => document.getElementById('grupo-nome').focus(), 50);
}

async function salvarGrupo(ev) {
    ev.preventDefault();
    const id = document.getElementById('grupo-id').value;
    const dataLocal = document.getElementById('grupo-data').value;
    const tamanho = Math.min(12, Math.max(2, parseInt(document.getElementById('grupo-tamanho').value) || 12));
    if (id && membrosDoGrupo(id).length > tamanho) {
        return mostrarToast('O grupo já tem mais personagens do que esse número de vagas.', 'error');
    }
    const dados = {
        nome: document.getElementById('grupo-nome').value.trim(),
        instancia: document.getElementById('grupo-instancia').value.trim() || null,
        data_hora: dataLocal ? new Date(dataLocal).toISOString() : null,
        tamanho_max: tamanho,
        observacao: document.getElementById('grupo-obs').value.trim() || null,
    };
    const req = id
        ? sb.from('grupos').update(dados).eq('id', id).select().single()
        : sb.from('grupos').insert({ ...dados, criado_por: estado.usuario.id }).select().single();
    const { data, error } = await req;
    if (error) return mostrarToast(traduzirErro(error), 'error');
    fecharModal('modal-grupo');
    mostrarToast(id ? 'Grupo atualizado!' : 'Grupo criado! Agora adicione os personagens.');
    await carregarTudo();
    if (!id && data) abrirEscolha(data.id);
}

async function removerGrupo(id) {
    const g = estado.grupos.find(x => x.id === id);
    if (!g || !(await confirmar(`Apagar o grupo "${g.nome}"?`))) return;
    const { error } = await sb.from('grupos').delete().eq('id', id);
    if (error) return mostrarToast(traduzirErro(error), 'error');
    mostrarToast('Grupo apagado.');
    carregarTudo();
}

function abrirEscolha(grupoId) {
    const g = estado.grupos.find(x => x.id === grupoId);
    if (!g) return;
    estado.grupoEscolhendo = grupoId;
    document.getElementById('escolher-nome-grupo').textContent = g.nome;
    document.getElementById('escolher-busca').value = '';
    renderizarEscolha();
    abrirModal('modal-escolher');
    setTimeout(() => document.getElementById('escolher-busca').focus(), 50);
}

function renderizarEscolha() {
    const grupoId = estado.grupoEscolhendo;
    const g = estado.grupos.find(x => x.id === grupoId);
    if (!g) return;
    const lista = document.getElementById('escolher-lista');
    const busca = document.getElementById('escolher-busca').value.trim().toLowerCase();
    const classe = document.getElementById('escolher-classe').value;
    const lvMin = parseInt(document.getElementById('escolher-lvmin').value) || 0;
    const atuais = membrosDoGrupo(grupoId);
    const idsAtuais = new Set(atuais.map(c => c.id));
    const donosAtuais = new Set(atuais.map(c => c.dono));
    const cheio = atuais.length >= g.tamanho_max;

    const candidatos = estado.personagens.filter(c =>
        (!busca || textoBuscaChar(c).includes(busca)) &&
        (!classe || c.classe === classe) &&
        c.level >= lvMin);

    if (!candidatos.length) {
        lista.innerHTML = '<p class="text-slate-500 text-sm sm:col-span-2 text-center py-6">Nenhum personagem encontrado.</p>';
        return;
    }

    lista.innerHTML = `<p class="sm:col-span-2 text-xs text-slate-500">${atuais.length}/${g.tamanho_max} no grupo${cheio ? ' · <strong class="text-red-600">grupo cheio</strong>' : ''}</p>` +
        candidatos.map(c => {
            const dentro = idsAtuais.has(c.id);
            const alertas = [];
            if (!dentro && donosAtuais.has(c.dono)) alertas.push('jogador já está no grupo');
            if (!dentro && atuais.length) {
                const lvs = atuais.map(x => x.level).concat(c.level);
                if (Math.max(...lvs) - Math.min(...lvs) > DIFERENCA_MAX_SHARE) alertas.push('quebra o share');
            }
            const acao = dentro
                ? `<button onclick="removerDoGrupo('${grupoId}', '${c.id}')" class="text-xs bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 px-2 py-1 rounded font-semibold">Tirar</button>`
                : `<button ${cheio ? 'disabled' : ''} onclick="adicionarAoGrupo('${grupoId}', '${c.id}')" class="text-xs bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 px-2 py-1 rounded font-semibold">Adicionar</button>`;
            return `
            <div class="flex items-center gap-3 p-2 rounded-lg border ${dentro ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200'}">
                <div class="w-9 h-9 bg-white rounded border border-slate-200 flex items-center justify-center shrink-0">
                    ${imgTag(candidatosEmblema(c.classe), fallbackEmblema(c.classe), c.classe, 'w-7 h-7 object-contain')}
                </div>
                <div class="min-w-0 flex-1">
                    <div class="font-bold text-sm text-slate-800 truncate">${esc(c.nome)}</div>
                    <div class="text-[11px] text-slate-600 truncate">${esc(c.classe)} · Lv ${c.level}/${c.job_level} · ${esc(nickDe(c.dono))}</div>
                    ${alertas.length ? `<div class="text-[10px] text-amber-700"><i class="fa-solid fa-triangle-exclamation"></i> ${alertas.join(', ')}</div>` : ''}
                </div>
                ${acao}
            </div>`;
        }).join('');
}

async function adicionarAoGrupo(grupoId, charId) {
    const posicao = membrosDoGrupo(grupoId).length;
    const { error } = await sb.from('grupo_membros').insert({ grupo_id: grupoId, personagem_id: charId, posicao });
    if (error) return mostrarToast(traduzirErro(error), 'error');
    await carregarTudo();
}

async function removerDoGrupo(grupoId, charId) {
    const { error } = await sb.from('grupo_membros').delete().eq('grupo_id', grupoId).eq('personagem_id', charId);
    if (error) return mostrarToast(traduzirErro(error), 'error');
    await carregarTudo();
}

function copiarGrupo(id) {
    const g = estado.grupos.find(x => x.id === id);
    const chars = membrosDoGrupo(id);
    const linhas = [
        `${g.nome}${g.instancia ? ' - ' + g.instancia : ''}${g.data_hora ? ' - ' + formatarData(g.data_hora) : ''}`,
        ...chars.map((c, i) => `${i + 1}. ${c.nome} (${c.classe} ${c.level}) - ${nickDe(c.dono)}`),
    ];
    navigator.clipboard.writeText(linhas.join('\n'))
        .then(() => mostrarToast('Lista copiada! Cole no Discord/WhatsApp.'))
        .catch(() => mostrarToast('Não consegui copiar.', 'error'));
}

// --- MEMBROS (ADMIN) ---
function renderizarMembros() {
    const tbody = document.getElementById('tabela-membros');
    const pendentes = estado.perfis.filter(p => !p.aprovado && p.papel !== 'admin');
    const badge = document.getElementById('badge-pendentes');
    badge.textContent = pendentes.length;
    badge.classList.toggle('hidden', !pendentes.length);

    const ordenados = [...estado.perfis].sort((a, b) => (a.aprovado === b.aprovado ? a.nick.localeCompare(b.nick) : a.aprovado ? 1 : -1));
    tbody.innerHTML = ordenados.map(p => {
        const qtd = estado.personagens.filter(c => c.dono === p.id).length;
        const eu = p.id === estado.usuario?.id;
        const status = p.papel === 'admin' ? '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800">Admin</span>'
            : p.aprovado ? '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">Aprovado</span>'
            : '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">Pendente</span>';
        const botoes = eu ? '<span class="text-xs text-slate-400">você</span>' : `
            ${!p.aprovado && p.papel !== 'admin' ? `<button onclick="atualizarMembro('${p.id}', {aprovado: true})" class="text-xs bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded font-semibold">Aprovar</button>` : ''}
            ${p.aprovado && p.papel !== 'admin' ? `<button onclick="atualizarMembro('${p.id}', {aprovado: false})" class="text-xs bg-white border border-slate-300 hover:bg-slate-50 px-2 py-1 rounded">Bloquear</button>` : ''}
            ${p.papel !== 'admin' ? `<button onclick="atualizarMembro('${p.id}', {papel: 'admin', aprovado: true})" class="text-xs bg-white border border-slate-300 hover:bg-slate-50 px-2 py-1 rounded">Tornar admin</button>`
                : `<button onclick="atualizarMembro('${p.id}', {papel: 'membro'})" class="text-xs bg-white border border-slate-300 hover:bg-slate-50 px-2 py-1 rounded">Tirar admin</button>`}
            <button onclick="removerMembro('${p.id}')" class="text-xs text-slate-400 hover:text-red-600 px-2 py-1" title="Remover membro e seus personagens"><i class="fa-solid fa-trash"></i></button>`;
        return `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
            <td class="px-4 py-3 font-semibold">${esc(p.nick)}</td>
            <td class="px-4 py-3 text-slate-500">${new Date(p.criado_em).toLocaleDateString('pt-BR')}</td>
            <td class="px-4 py-3">${qtd}</td>
            <td class="px-4 py-3">${status}</td>
            <td class="px-4 py-3 text-right space-x-1 whitespace-nowrap">${botoes}</td>
        </tr>`;
    }).join('');
}

async function atualizarMembro(id, campos) {
    const { error } = await sb.from('perfis').update(campos).eq('id', id);
    if (error) return mostrarToast(traduzirErro(error), 'error');
    mostrarToast('Membro atualizado.');
    carregarTudo();
}

async function removerMembro(id) {
    const p = estado.perfis.find(x => x.id === id);
    if (!p || !(await confirmar(`Remover ${p.nick} da guild? Os personagens dele serão apagados e os grupos que ele criou ficam só para admins editarem. (O login continua existindo no Supabase, mas sem perfil ele não consegue editar nada.)`))) return;
    const { error } = await sb.from('perfis').delete().eq('id', id);
    if (error) return mostrarToast(traduzirErro(error), 'error');
    mostrarToast('Membro removido.');
    carregarTudo();
}

// --- INICIALIZAÇÃO ---
window.addEventListener('DOMContentLoaded', async () => {
    document.getElementById('titulo-guild').textContent = CFG.NOME_GUILD || 'Sem milagre eu não consigo';
    document.title = CFG.NOME_GUILD || 'Sem milagre eu não consigo';
    preencherSelectClasses(document.getElementById('char-classe'), false);
    preencherSelectClasses(document.getElementById('filtro-classe-chars'), true);
    preencherSelectClasses(document.getElementById('escolher-classe'), true);
    document.getElementById('lista-instancias').innerHTML = INSTANCIAS.map(i => `<option value="${esc(i)}">`).join('');

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') ['modal-confirmar', 'modal-escolher', 'modal-personagem', 'modal-grupo', 'modal-auth']
            .forEach(id => { if (!document.getElementById(id).classList.contains('hidden')) id === 'modal-confirmar' ? responderConfirmacao(false) : fecharModal(id); });
    });

    if (!configurado) {
        document.getElementById('aviso-config').classList.remove('hidden');
        renderizarTudo();
        return;
    }

    const { data: { session } } = await sb.auth.getSession();
    estado.usuario = session?.user || null;
    await carregarTudo();

    sb.auth.onAuthStateChange((_evento, sessao) => {
        const antes = estado.usuario?.id;
        estado.usuario = sessao?.user || null;
        if (antes !== estado.usuario?.id) carregarTudo();
    });

    // Recarrega quando o usuário volta para a aba do navegador
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') carregarTudo();
    });
});
