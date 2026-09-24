// Base de dados e gerenciamento em nuvem (Supabase) - Centro Clínico Conrado Almeida
const STORAGE_KEY = 'conrado_blog_posts';

export const SUPABASE_URL = 'https://afyabfzgxxkczjlrnypd.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_M3CIF8c6PM0rMUXL7S-Ntw_2ZJL_sl3';
export const SUPABASE_SECRET_KEY = 'sb_secret_IjrO-vy7HP101qUmR4432A_OlqX3e1G';
export const SUPABASE_STORAGE_BUCKET = 'blog-images';

const SUPABASE_HEADERS = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`
};

export const PT_MONTHS = {
  janeiro: 0,
  fevereiro: 1,
  marco: 2,
  março: 2,
  abril: 3,
  maio: 4,
  junho: 5,
  julho: 6,
  agosto: 7,
  setembro: 8,
  outubro: 9,
  novembro: 10,
  dezembro: 11
};

export const initialBlogPosts = [
  {
    id: '1',
    slug: 'saude-pulmonar-quando-procurar-um-pneumologista',
    title: 'Saúde Pulmonar: Quando Procurar um Pneumologista e Como Manter a Respiração Saudável',
    category: 'Pneumologia',
    author: {
      name: 'Clínica Conrado Almeida',
      role: 'Pneumologia & Saúde Respiratória',
      avatar: 'imgs/logoconrado.png'
    },
    publishedAt: '20 de Setembro de 2026',
    readTime: '5 min de leitura',
    coverImage: 'https://afyabfzgxxkczjlrnypd.supabase.co/storage/v1/object/public/blog-images/capa-saude-pulmonar.webp',
    excerpt: 'Tosse persistente, falta de ar e cansaço incomum são sinais de alerta. Entenda quando é hora de agendar uma consulta com um pneumologista e como prevenir complicações respiratórias.',
    tldr: 'A saúde respiratória impacta diretamente a energia diária, o sono e a imunidade. Sintomas respiratórios que duram mais de duas semanas requerem investigação clínica especializada com espirometria e acompanhamento direcionado.',
    content: `
      <h2>A Importância da Atenção Precoce ao Sistema Respiratório</h2>
      <p>O ar que respiramos sustenta todas as funções vitais do organismo. No entanto, muitas pessoas se acostumam com sintomas como cansaço fácil, pigarro matinal frequente ou tosse seca prolongada, acreditando serem apenas "resfriados mal curados".</p>
      <p>No Centro Clínico Conrado Almeida, a pneumologia é tratada com um olhar preventivo e humanizado, buscando identificar e controlar doenças respiratórias antes que elas comprometam a qualidade de vida e o bem-estar do paciente.</p>

      <h2>Principais Sinais para Agendar uma Consulta</h2>
      <ul>
        <li><strong>Falta de ar (dispneia):</strong> Especialmente ao realizar atividades simples do dia a dia, como subir escadas ou caminhar distâncias curtas.</li>
        <li><strong>Tosse com mais de três semanas:</strong> Seja ela seca ou produtiva, exige investigação diagnóstica precisa.</li>
        <li><strong>Chiado ou sensação de aperto no peito:</strong> Sintoma característico de asma e bronquite que merece controle medicamentoso adequado.</li>
        <li><strong>Histórico de tabagismo ou exposição à fumaça:</strong> Fumantes e ex-fumantes devem realizar check-ups respiratórios regulares.</li>
      </ul>

      <h2>Acompanhamento Integrado e Exames de Apoio</h2>
      <p>Através de exames de função pulmonar como a espirometria e a avaliação tomográfica detalhada, o pneumologista consegue diagnosticar desde quadros alérgicos leves até Doença Pulmonar Obstrutiva Crônica (DPOC) e fibroses, indicando o tratamento mais moderno e assertivo para cada caso.</p>

      <h2>Agende Sua Avaliação Preventiva</h2>
      <p>Cuidar da sua respiração é garantir vitalidade para todas as fases da vida. Se você ou alguém da sua família apresenta sintomas respiratórios, entre em contato conosco e agende uma avaliação no Centro Clínico Conrado Almeida.</p>
    `
  },
  {
    id: '2',
    slug: 'odontopediatria-primeiros-cuidados-com-o-sorriso-infantil',
    title: 'Odontopediatria: A Importância dos Primeiros Cuidados para um Sorriso Saudável por Toda a Vida',
    category: 'Odontologia',
    author: {
      name: 'Clínica Conrado Almeida',
      role: 'Odontopediatria & Odontologia Integrada',
      avatar: 'imgs/logoconrado.png'
    },
    publishedAt: '18 de Setembro de 2026',
    readTime: '4 min de leitura',
    coverImage: 'https://afyabfzgxxkczjlrnypd.supabase.co/storage/v1/object/public/blog-images/capa-odontopediatria.webp',
    excerpt: 'Descubra a idade ideal para a primeira visita ao dentista e como o atendimento odontopediátrico humanizado constrói uma relação positiva e livre de traumas com o cuidado dental.',
    tldr: 'A primeira consulta odontológica deve acontecer logo no nascimento dos primeiros dentes de leite. O foco é a prevenção, orientação aos pais e a criação de hábitos saudáveis desde a primeira infância.',
    content: `
      <h2>A Odontopediatria vai muito além de tratar cáries</h2>
      <p>A infância é o período decisivo para moldar a arcada dentária, a mastigação, a respiração e a fonética da criança. Levar o bebê ou a criança ao dentista logo cedo é a melhor forma de prevenir problemas complexos de oclusão e cáries na infância.</p>

      <h2>Quando levar a criança pela primeira vez?</h2>
      <p>A Sociedade Brasileira de Odontopediatria orienta que a primeira consulta aconteça por volta dos 6 meses de vida, ou assim que despontar o primeiro dentinho de leite. Nessa fase, as orientações de higiene bucal para os pais são fundamentais:</p>
      <ul>
        <li>Escolha correta da escova infantil com cerdas macias e cabeça compacta.</li>
        <li>Uso adequado de pasta com flúor na quantidade certa (grão de arroz cru para bebês).</li>
        <li>Identificação precoce de hábitos deletérios como uso excessivo de chupeta ou sucção digital.</li>
      </ul>

      <h2>Consultório Lúdico e Acolhimento sem Medo</h2>
      <p>Aqui no Centro Clínico Conrado Almeida, nosso ambiente foi preparado com muito carinho para que os pequenos sintam confiança e segurança em cada atendimento. Transformamos o momento da consulta em uma experiência divertida, acolhedora e positiva.</p>
    `
  },
  {
    id: '3',
    slug: 'tomografia-odontologica-3d-precisao-e-seguranca',
    title: 'Tomografia Computadorizada 3D na Odontologia: Diagnósticos Precisos e Tratamentos Previsíveis',
    category: 'Exames de Imagem',
    author: {
      name: 'Clínica Conrado Almeida',
      role: 'Radiologia & Diagnóstico Odontológico',
      avatar: 'imgs/logoconrado.png'
    },
    publishedAt: '15 de Setembro de 2026',
    readTime: '6 min de leitura',
    coverImage: 'https://afyabfzgxxkczjlrnypd.supabase.co/storage/v1/object/public/blog-images/capa-tomografia-3d.webp',
    excerpt: 'Entenda como o exame tomográfico Cone Beam de alta definição permite planejar implantes, cirurgias e tratamentos ortodônticos com máxima segurança e mínima dose de radiação.',
    tldr: 'A tomografia odontológica computadorizada Feixe Cônico (Cone Beam) oferece visualização tridimensional real da estrutura óssea e dentes, sendo indispensável para implantes dentários, cirurgias de sisos e diagnósticos de alta complexidade.',
    content: `
      <h2>A Revolução da Imagem Tridimensional</h2>
      <p>As radiografias bidimensionais tradicionais foram um marco histórico, mas possuem limitações importantes por sobreporem estruturas anatômicas. A Tomografia Computadorizada Cone Beam (CBCT) transformou esse cenário ao reconstruir a maxila e a mandíbula em formato 3D com resolução milimétrica.</p>

      <h2>Onde a Tomografia é Essencial?</h2>
      <ul>
        <li><strong>Planejamento de Implantes Dentários:</strong> Avaliação exata da altura e espessura óssea, evitando lesões a nervos e seios maxilares.</li>
        <li><strong>Dentes Inclusos e Extração de Sisos:</strong> Determinação da proximidade do dente com o canal mandibular e estruturas nobres.</li>
        <li><strong>Endodontia (Tratamento de Canal):</strong> Localização de canais acessórios, fraturas radiculares e lesões periapicais não visíveis no raio-X convencional.</li>
        <li><strong>Ortodontia e Ortopedia Facial:</strong> Análise cefalométrica 3D precisa para tratamentos com alinhadores invisíveis ou aparelhos fixos.</li>
      </ul>

      <h2>Tecnologia de Ponta na Conrado Almeida</h2>
      <p>A clínica conta com equipamento próprio de tomografia e radiologia digital de última geração, garantindo exames ultrarrápidos, com baixíssima radiação e entrega digital em alta definição para o seu dentista.</p>
    `
  },
  {
    id: '4',
    slug: 'cuidados-com-a-pele-e-estetica-integrada',
    title: 'Gerenciamento de Pele e Estética Integrada: Ciência e Naturalidade nos Cuidados Diários',
    category: 'Estética & Saúde',
    author: {
      name: 'Clínica Conrado Almeida',
      role: 'Estética & Gerenciamento de Pele',
      avatar: 'imgs/logoconrado.png'
    },
    publishedAt: '12 de Setembro de 2026',
    readTime: '5 min de leitura',
    coverImage: 'https://afyabfzgxxkczjlrnypd.supabase.co/storage/v1/object/public/blog-images/capa-gerenciamento-pele.webp',
    excerpt: 'Conheça os protocolos modernos de rejuvenescimento, limpeza profunda 4D e hidratação que valorizam sua beleza natural preservando a barreira cutânea e a saúde da pele.',
    tldr: 'O gerenciamento de pele moderno alia tecnologia a protocolos personalizados. Procedimentos como hidratação profunda, peelings suaves e limpeza 4D agem na renovação celular respeitando as características únicas de cada rosto.',
    content: `
      <h2>A Pele como Espelho da Saúde Integral</h2>
      <p>A pele é o maior órgão do corpo humano e atua como barreira protetora contra agressões externas. Cuidar da pele não é apenas uma questão de estética passageira, mas um pilar essencial de saúde e autoestima duradouras.</p>

      <h2>Pilares do Gerenciamento de Pele Eficiente</h2>
      <ul>
        <li><strong>Higienização e Limpeza de Pele 4D:</strong> Desobstrui os poros, remove impurezas e prepara a derme para absorver ativos com mais eficácia.</li>
        <li><strong>Hidratação e Estímulo de Colágeno:</strong> Devolve viço, luminosidade e elasticidade através de ativos biocompatíveis.</li>
        <li><strong>Proteção Solar Diária:</strong> O protetor solar com amplo espectro é o cosmético antienvelhecimento mais poderoso que existe.</li>
      </ul>

      <h2>Agende seu Diagnóstico Facial</h2>
      <p>No Centro Clínico Conrado Almeida, avaliamos seu tipo de pele e montamos um plano de cuidados individualizado para que você conquiste uma pele luminosa, jovem e saudável.</p>
    `
  }
];

// Utilitários de Data e Agendamento
export function parsePostDate(dateStr) {
  if (!dateStr) return null;
  const str = String(dateStr).trim();

  // Se for ISO ou formato que Date entende diretamente
  const directDate = new Date(str);
  if (!isNaN(directDate.getTime()) && (str.includes('-') || str.includes('T') || str.includes('/'))) {
    return directDate;
  }

  // Se for formato brasileiro: "20 de Setembro de 2026" ou "20 de Setembro de 2026 às 15:30"
  const match = str.toLowerCase().match(/(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})(?:\s+(?:às|as)\s+(\d{1,2}):(\d{2}))?/);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = PT_MONTHS[match[2]];
    const year = parseInt(match[3], 10);
    const hours = match[4] ? parseInt(match[4], 10) : 0;
    const minutes = match[5] ? parseInt(match[5], 10) : 0;
    if (month !== undefined) {
      return new Date(year, month, day, hours, minutes);
    }
  }

  return isNaN(directDate.getTime()) ? null : directDate;
}

export function isPostPublished(post, now = new Date()) {
  if (!post) return false;
  const dateStr = post.rawPublishedAt || post.publishedAt || post.published_at;
  if (!dateStr) return true;
  const date = parsePostDate(dateStr);
  if (!date) return true;
  return date.getTime() <= now.getTime();
}

export function formatPostDate(dateInput) {
  if (!dateInput) return '';
  const date = dateInput instanceof Date ? dateInput : parsePostDate(dateInput);
  if (!date) return String(dateInput);

  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day} de ${month} de ${year}`;
}

export function formatScheduleDateTime(dateInput) {
  if (!dateInput) return '';
  const date = dateInput instanceof Date ? dateInput : parsePostDate(dateInput);
  if (!date) return String(dateInput);

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} às ${hours}:${minutes}`;
}

// Utilitários de conversão Banco <-> Frontend
function dbToPost(item) {
  const parsedDate = parsePostDate(item.published_at);
  const now = new Date();
  const isScheduled = parsedDate ? parsedDate.getTime() > now.getTime() : false;
  const formatted = item.published_at ? formatPostDate(item.published_at) : '';

  return {
    id: String(item.id),
    slug: item.slug,
    title: item.title,
    category: item.category,
    publishedAt: formatted || item.published_at || '',
    rawPublishedAt: item.published_at || '',
    formattedDate: formatted || item.published_at || '',
    isScheduled,
    status: isScheduled ? 'scheduled' : 'published',
    readTime: item.read_time || '5 min de leitura',
    coverImage: item.cover_image || 'assets/clinica/consultorio-01.jpg',
    excerpt: item.excerpt || '',
    tldr: item.tldr || '',
    content: item.content || '',
    author: {
      name: item.author_name || 'Clínica Conrado Almeida',
      role: item.author_role || 'Corpo Clínico & Equipe Integrada',
      avatar: item.author_avatar || 'imgs/logoconrado.png'
    }
  };
}

function postToDb(post) {
  let pubDate = post.publishedAt;
  if (!pubDate || pubDate === post.formattedDate) {
    pubDate = post.rawPublishedAt || pubDate;
  }
  if (!pubDate) {
    pubDate = new Date().toISOString();
  }

  return {
    slug: post.slug || slugify(post.title),
    title: post.title,
    category: post.category,
    published_at: pubDate,
    read_time: post.readTime || '5 min de leitura',
    cover_image: post.coverImage || 'assets/clinica/consultorio-01.jpg',
    excerpt: post.excerpt || '',
    tldr: post.tldr || '',
    content: post.content || '',
    author_name: post.author?.name || 'Clínica Conrado Almeida',
    author_role: post.author?.role || 'Corpo Clínico & Equipe Integrada',
    author_avatar: post.author?.avatar || 'imgs/logoconrado.png'
  };
}

function getLocalFallback() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Erro ao ler cache local:', e);
  }
  return initialBlogPosts.map(dbToPost);
}

// Funções Principais de Acesso com Nuvem Supabase
export async function getBlogPosts(options = {}) {
  const includeScheduled = options.includeScheduled ?? false;
  let allPosts = [];

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?select=*&order=id.desc`, {
      headers: SUPABASE_HEADERS
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        allPosts = data.map(dbToPost);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(allPosts));
        } catch (e) {}
      }
    }
  } catch (err) {
    console.warn('Supabase offline ou inacessível, usando cache local:', err);
    allPosts = getLocalFallback();
  }

  if (allPosts.length === 0) {
    allPosts = getLocalFallback();
  }

  if (includeScheduled) {
    return allPosts;
  }

  return allPosts.filter((p) => !p.isScheduled);
}

export function getCachedBlogPosts(options = {}) {
  const includeScheduled = options.includeScheduled ?? false;
  const posts = getLocalFallback();
  return includeScheduled ? posts : posts.filter((p) => !p.isScheduled);
}

export async function getPostBySlugOrId(identifier, options = {}) {
  const posts = await getBlogPosts({ includeScheduled: true });
  const post = posts.find((p) => String(p.id) === String(identifier) || p.slug === identifier) || null;
  if (!post) return null;

  const includeScheduled = options.includeScheduled ?? false;
  if (!includeScheduled && post.isScheduled) {
    return null;
  }
  return post;
}

export async function saveOrUpdateBlogPost(postData) {
  const dbPayload = postToDb(postData);

  try {
    if (postData.id && !isNaN(Number(postData.id))) {
      // Atualiza registro existente no Supabase
      const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${postData.id}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(dbPayload)
      });
      if (!res.ok) throw new Error(`Erro PATCH Supabase: ${res.statusText}`);
    } else {
      // Insere novo registro no Supabase
      const res = await fetch(`${SUPABASE_URL}/rest/v1/posts`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(dbPayload)
      });
      if (!res.ok) throw new Error(`Erro POST Supabase: ${res.statusText}`);
    }
  } catch (err) {
    console.error('Erro ao salvar no Supabase:', err);
    throw err;
  }

  return await getBlogPosts({ includeScheduled: true });
}

export async function deleteBlogPost(id) {
  try {
    if (id && !isNaN(Number(id))) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${id}`, {
        method: 'DELETE',
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`
        }
      });
      if (!res.ok) throw new Error(`Erro DELETE Supabase: ${res.statusText}`);
    }
  } catch (err) {
    console.error('Erro ao deletar no Supabase:', err);
    throw err;
  }

  return await getBlogPosts({ includeScheduled: true });
}

export async function resetToInitialPosts() {
  try {
    // Limpa a tabela
    await fetch(`${SUPABASE_URL}/rest/v1/posts?id=gt.0`, {
      method: 'DELETE',
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`
      }
    });

    // Insere novamente os iniciais
    for (const p of initialBlogPosts) {
      await fetch(`${SUPABASE_URL}/rest/v1/posts`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(postToDb(p))
      });
    }
  } catch (err) {
    console.error('Erro ao resetar no Supabase:', err);
  }

  return await getBlogPosts({ includeScheduled: true });
}

export function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

/**
 * Converte qualquer imagem (JPG, PNG, WebP, etc.) para WebP otimizado via HTML5 Canvas
 * @param {File|Blob} file
 * @param {number} maxDimension
 * @param {number} quality
 * @returns {Promise<{ blob: Blob, fileName: string, originalSize: number, webpSize: number, width: number, height: number, savingsPercent: number }>}
 */
export async function convertImageToWebP(file, maxDimension = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Nenhum arquivo fornecido para conversão.'));

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler arquivo da imagem.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo selecionado não é uma imagem válida.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        // Redimensiona proporcionalmente caso ultrapasse a dimensão máxima (ex: fotos de alta resolução de câmeras)
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Não foi possível inicializar canvas 2D.'));

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error('Falha na conversão para formato WebP.'));
            const originalSize = file.size || 0;
            const webpSize = blob.size;
            const savingsPercent = originalSize > 0 ? Math.round(((originalSize - webpSize) / originalSize) * 100) : 0;
            const originalName = file.name || 'imagem.png';
            const baseName = originalName.replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^\w-]/g, '-');
            const fileName = `capa-${Date.now()}-${baseName || 'artigo'}.webp`;

            resolve({
              blob,
              fileName,
              originalSize,
              webpSize,
              width,
              height,
              savingsPercent
            });
          },
          'image/webp',
          quality
        );
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Envia um Blob/File WebP diretamente para o bucket blog-images no Supabase Storage
 * @param {Blob} webpBlob
 * @param {string} fileName
 * @returns {Promise<{ publicUrl: string, fileName: string, key: string }>}
 */
export async function uploadWebPToSupabase(webpBlob, fileName) {
  if (!fileName) {
    fileName = `capa-${Date.now()}.webp`;
  }
  const cleanFileName = fileName.endsWith('.webp') ? fileName : `${fileName}.webp`;
  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_STORAGE_BUCKET}/${cleanFileName}`;

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      'Content-Type': 'image/webp',
      'x-upsert': 'true'
    },
    body: webpBlob
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Erro ao enviar para o Supabase Storage (${res.status}): ${errorText}`);
  }

  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/${cleanFileName}`;
  return {
    publicUrl,
    fileName: cleanFileName,
    key: `${SUPABASE_STORAGE_BUCKET}/${cleanFileName}`
  };
}

if (typeof window !== 'undefined') {
  window.BlogData = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    SUPABASE_SECRET_KEY,
    SUPABASE_STORAGE_BUCKET,
    PT_MONTHS,
    parsePostDate,
    isPostPublished,
    formatPostDate,
    formatScheduleDateTime,
    initialBlogPosts,
    getBlogPosts,
    getCachedBlogPosts,
    getPostBySlugOrId,
    saveOrUpdateBlogPost,
    deleteBlogPost,
    resetToInitialPosts,
    slugify,
    convertImageToWebP,
    uploadWebPToSupabase
  };
}
