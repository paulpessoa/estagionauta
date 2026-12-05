[English](design-system.md) | **Português**

# Design system

Este documento se baseia no **[DESIGN.md](DESIGN.md)**, a especificação de marca e visual do Estagionauta, e o relaciona com o que está implementado hoje no código (`tailwind.config.ts`, `src/index.css`, `components.json`, `src/components/ui/`).

> **Status.** O DESIGN.md define a identidade "cósmica" desejada (paleta própria, Space Grotesk + Inter, tema escuro como padrão). O código hoje usa os **tokens padrão do shadcn/ui (base `slate`)** mais classes da paleta do Tailwind (principalmente violet, indigo, blue e purple) aplicadas componente a componente. Os tokens de marca do DESIGN.md ainda não existem como variáveis CSS, e o app está travado no tema claro. As duas camadas estão documentadas abaixo, seguidas de uma lista de diferenças.

## 1. Marca

Do [DESIGN.md](DESIGN.md):

- **Nome:** Estagionauta (estagiário + astronauta)
- **Slogan:** "Sua missão rumo ao estágio ideal"
- **Público:** universitários brasileiros (18–25), nativos digitais, atentos ao orçamento
- **Metáfora:** uma missão espacial. O estudante é um astronauta navegando pelas possibilidades de carreira; o tema é um pano de fundo sutil, não um parque temático.
- **Arquivos de logo:** `public/logo.png` (header e footer), `public/estagionauta.svg` (imagem Open Graph), favicons e `site.webmanifest` em `public/`.

## 2. Cores

### 2.1 Paleta da marca (alvo, do DESIGN.md)

| Token | HSL | Hex | Uso |
|---|---|---|---|
| `--cosmic-indigo` | `245 58% 51%` | `#5B4AE4` | Cor principal: CTAs, links, foco |
| `--cosmic-indigo-light` | `245 80% 68%` | `#8B7EF2` | Hover, acentos secundários |
| `--cosmic-indigo-dark` | `245 58% 40%` | `#463AB5` | Pressionado, primária no tema escuro |
| `--nebula-violet` | `270 60% 58%` | `#9B59D0` | Pontas de gradiente, destaques |
| `--aurora-teal` | `174 62% 47%` | `#2DB8A0` | Sucesso, feedback positivo, créditos |
| `--solar-amber` | `38 95% 60%` | `#F5A623` | Avisos, badges, premium |
| `--meteor-rose` | `340 75% 60%` | `#E44D7B` | Ações destrutivas, alertas urgentes |

Neutros (`--void-*`): `950 #0A0B14`, `900 #111224`, `800 #1A1B33`, `700 #2A2B47`, `600 #4A4B6A`, `400 #8B8CA8`, `200 #CDCEE0`, `100 #EDEDF5`, `50 #F7F7FC`, `0 #FFFFFF`. O tema escuro usa 950–600 para fundos, superfícies, bordas e texto secundário; o claro usa 200–0.

Gradientes: `--gradient-cosmic` (`#5B4AE4 → #9B59D0 → #E44D7B`, hero e CTA), `--gradient-nebula` (brilho de card com indigo/violeta a 8%), `--gradient-aurora` (`#2DB8A0 → #5B4AE4`, sucesso/créditos), `--gradient-void` (fundo radial escuro).

> Observação: no DESIGN.md as colunas HSL e hex são próximas, mas não idênticas (por exemplo, `245 58% 51%` vira `#463ACB`, não `#5B4AE4`). Vale escolher uma como canônica ao levar esses tokens para o `src/index.css`.

### 2.2 Tokens semânticos implementados (`src/index.css`)

São as variáveis do shadcn/ui consumidas pelo `tailwind.config.ts` como `hsl(var(--token))`.

| Token | Claro (HSL / hex) | Escuro (HSL / hex) | Uso |
|---|---|---|---|
| `--background` | `0 0% 100%` / `#FFFFFF` | `222.2 84% 4.9%` / `#020817` | Fundo da página |
| `--foreground` | `222.2 84% 4.9%` / `#020817` | `210 40% 98%` / `#F8FAFC` | Texto |
| `--card`, `--popover` | igual ao background | igual ao background | Cards, popovers |
| `--primary` | `222.2 47.4% 11.2%` / `#0F172A` | `210 40% 98%` / `#F8FAFC` | Botão padrão, links, spinners |
| `--primary-foreground` | `210 40% 98%` / `#F8FAFC` | `222.2 47.4% 11.2%` / `#0F172A` | Texto sobre primária |
| `--secondary`, `--muted`, `--accent` | `210 40% 96.1%` / `#F1F5F9` | `217.2 32.6% 17.5%` / `#1E293B` | Botões secundários, hover, áreas neutras |
| `--muted-foreground` | `215.4 16.3% 46.9%` / `#64748B` | `215 20.2% 65.1%` / `#94A3B8` | Texto secundário |
| `--destructive` | `0 84.2% 60.2%` / `#EF4444` | `0 62.8% 30.6%` / `#7F1D1D` | Ações destrutivas |
| `--border`, `--input` | `214.3 31.8% 91.4%` / `#E2E8F0` | `217.2 32.6% 17.5%` / `#1E293B` | Bordas, inputs |
| `--ring` | `222.2 84% 4.9%` / `#020817` | `212.7 26.8% 83.9%` / `#CBD5E1` | Anel de foco |
| `--sidebar-*` | fundo `0 0% 98%`, ring `#3B82F6` | fundo `240 5.9% 10%`, primária `#1D4ED8` | Componente sidebar do shadcn |
| `--radius` | `0.5rem` | — | Raio base |

### 2.3 A cor da marca na prática

Como a paleta da marca ainda não virou token, os componentes usam classes do Tailwind direto:

- **Acentos da marca:** `violet-500/600`, `indigo-600`, `blue-600`, `purple-600/700` (texto, bordas, anéis de foco como `focus-visible:ring-violet-500`).
- **Gradientes recorrentes:** `from-violet-600 to-indigo-600` é o mais repetido; o hero da landing usa `from-blue-600 via-purple-600 to-purple-700`; os CTAs do header usam `from-cyan-500 via-blue-500 to-purple-600`.
- **Neutros:** `gray-300…900` e `slate-200/700` para texto e superfícies.
- **Status:** `green-*` / `teal-*` para sucesso e créditos, `yellow-*` / `amber-*` para avisos e premium, `red-*` para erros — os mesmos papéis que o DESIGN.md dá a aurora teal, solar amber e meteor rose.
- **Pulso do Rover:** o botão flutuante do Rover usa o keyframe `pulse-shadow` com `rgba(124, 58, 237, …)` (violet-600), declarado em `src/App.tsx`.

## 3. Tipografia

**Alvo (DESIGN.md)**

| Papel | Fonte | Fallback | Peso |
|---|---|---|---|
| Títulos | Space Grotesk | `system-ui, sans-serif` | 600–700 |
| Corpo | Inter | `system-ui, sans-serif` | 400–500 |
| Mono | JetBrains Mono | `monospace` | 400 |

| Nível | Tamanho | Peso | Altura de linha | Tracking |
|---|---|---|---|---|
| display | 48px / 3rem | 700 | 1.1 | -0.02em |
| h1 | 36px / 2.25rem | 700 | 1.2 | -0.015em |
| h2 | 28px / 1.75rem | 600 | 1.25 | -0.01em |
| h3 | 22px / 1.375rem | 600 | 1.3 | -0.005em |
| h4 | 18px / 1.125rem | 600 | 1.4 | 0 |
| body-lg | 18px / 1.125rem | 400 | 1.6 | 0 |
| body | 16px / 1rem | 400 | 1.6 | 0 |
| body-sm | 14px / 0.875rem | 400 | 1.5 | 0 |
| label | 12px / 0.75rem | 500 | 1.4 | 0.04em |

**Implementado**

- Nenhuma web font é carregada globalmente (`index.html` e `src/index.css` não importam fontes), então a UI usa a pilha sans padrão do Tailwind. O Inter só é importado no template de impressão/exportação da calculadora de recesso (`src/pages/CalculadoraRecesso.tsx`).
- Tamanhos vêm do Tailwind. Mais usados: `text-sm` e `text-xs` no texto de interface; `text-xl` a `text-4xl` em títulos; `text-5xl`/`text-6xl` só em heros.
- Pesos: predominam `font-medium`, `font-semibold` e `font-bold`; `font-extrabold`/`font-black` aparecem em alguns números e títulos de destaque.

## 4. Espaçamento, layout, raio e sombras

**Alvo (DESIGN.md):** escala com base 4px (`xs 4`, `sm 8`, `md 16`, `lg 24`, `xl 32`, `2xl 48`, `3xl 64`, `4xl 96`); container com no máximo 1200px e padding de 16/24/32px; grid de 12 colunas no desktop; gaps de 24px; cards `rounded-2xl` com 24px de padding; botões e inputs `rounded-xl`.

**Implementado**

- Escala padrão do Tailwind (4px). Mais frequentes: `gap-2`, `gap-1`, `gap-4`, `p-4`, `px-4`.
- Convenção de container das páginas (de `docs/task.md`): `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`. O `container` do Tailwind é centralizado com padding `2rem` e máximo de `1400px` em `2xl`.
- Tokens de raio: `lg = var(--radius)` (8px), `md = 6px`, `sm = 4px`. Na prática `rounded-full` (avatares, badges, pílulas) e `rounded-lg` são os mais usados, depois `rounded-xl` e `rounded-md`; `rounded-2xl` é raro.
- Sombras: padrão do Tailwind, principalmente `shadow-md`, `shadow-sm` e `shadow-lg`; `shadow-2xl` em cards de destaque da landing.
- Header: fixo, vidro translúcido (`bg-white/30 backdrop-blur-lg`, `border-border/40`, `shadow-lg`); o conteúdo é deslocado com `pt-14`.

## 5. Breakpoints

| Nome | Largura | Origem |
|---|---|---|
| `sm` | ≥ 640px | Padrão do Tailwind |
| `md` | ≥ 768px | Padrão do Tailwind; também `MOBILE_BREAKPOINT` em `src/hooks/use-mobile.tsx` |
| `lg` | ≥ 1024px | Padrão do Tailwind |
| `xl` | ≥ 1280px | Padrão do Tailwind |
| `2xl` (container) | 1400px | `tailwind.config.ts` |

O DESIGN.md nomeia as mesmas faixas como `mobile` (< 640), `tablet` (640–1023), `desktop` (≥ 1024) e `wide` (≥ 1400). `md:` é de longe o prefixo responsivo mais usado, seguido de `sm:` e `lg:`.

## 6. Tema escuro

- O Tailwind usa `darkMode: ["class"]` e o `src/index.css` define um conjunto completo de tokens em `.dark`.
- O `src/App.tsx` monta o `next-themes` com `defaultTheme="light"`, `forcedTheme="light"` e `enableSystem={false}`, então **hoje o app sai só no tema claro**. O `src/components/theme-toggle.tsx` existe, mas não está montado.
- O DESIGN.md pede **tema escuro como padrão** ("espaço profundo", nunca preto puro; usar `--void-950`). Alguns componentes já têm classes `dark:` (o header, por exemplo), o que ajuda quando o tema for liberado.

## 7. Ícones

- **Biblioteca:** `lucide-react` (importada em cerca de 80 arquivos).
- **Tamanhos no código:** botões do shadcn forçam `[&_svg]:size-4` (16px); ícones inline usam em geral `h-4 w-4`; loaders usam `h-8 w-8`.
- **Diretriz (DESIGN.md):** 20px padrão, 16px em contextos compactos, 24px em hero/estados vazios, traço 1.5, cor herdada do texto. Ícones temáticos: `Rocket` (início/CTA), `Star` (avaliações, premium), `Sparkles` (IA), `Globe` (mapa/agências), `Award` (conquistas), `GraduationCap` (educação), `Briefcase` (carreira).

## 8. Movimento

- `tailwindcss-animate` mais os keyframes `accordion-down/up` do shadcn (0.2s ease-out).
- Framer Motion é usado na gaveta do Rover e no simulador de entrevistas.
- Keyframe `pulse-shadow` no botão flutuante do Rover (`src/App.tsx`).
- `src/components/Starfield.tsx` implementa o fundo de partículas citado no DESIGN.md, mas não é importado por nenhuma página hoje.
- Regras do DESIGN.md: ease-out, nada acima de 400ms, hover de botão 200ms, hover de card 300ms, entrada de modal 250ms, respeitar `prefers-reduced-motion`. Não há tratamento de movimento reduzido nos estilos ativos (o `src/App.css`, que tem um, é sobra do template do Vite e não é importado).

## 9. Componentes

### 9.1 Primitivos do shadcn/ui (`src/components/ui/`)

Configurados pelo `components.json` (style `default`, base `slate`, variáveis CSS ligadas, aliases `@/components`, `@/lib`, `@/hooks`). Disponíveis: accordion, alert, alert-dialog, aspect-ratio, avatar, badge, breadcrumb, button, calendar, card, carousel, chart, checkbox, collapsible, command, context-menu, dialog, drawer, dropdown-menu, form, hover-card, input, input-otp, label, menubar, navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, sidebar, skeleton, slider, sonner, switch, table, tabs, textarea, toast/toaster, toggle, toggle-group, tooltip.

Adições do projeto na mesma pasta: `searchable-select.tsx`, `avatar-upload.tsx` (upload para o Supabase Storage), `confirm-dialog.tsx`.

**Button** (`button.tsx`, CVA)

| Variante | Estilo |
|---|---|
| `default` | `bg-primary text-primary-foreground hover:bg-primary/90` |
| `destructive` | `bg-destructive text-destructive-foreground` |
| `outline` | `border border-input bg-background`, accent no hover |
| `secondary` | `bg-secondary text-secondary-foreground` |
| `ghost` | transparente, accent no hover |
| `link` | texto primário, sublinhado no hover |

Tamanhos: `default` (`h-10 px-4`), `sm` (`h-9 px-3`), `lg` (`h-11 px-8`), `icon` (`h-10 w-10`). Todos usam `rounded-md`, `font-medium`, `focus-visible:ring-2 ring-ring ring-offset-2` e `disabled:opacity-50`. Os CTAs da marca são botões comuns com classes de gradiente adicionadas no lugar.

**Badge** (`badge.tsx`): `default`, `secondary`, `destructive`, `outline`; `rounded-full px-2.5 py-0.5 text-xs font-semibold`.

**Toasts:** Sonner e o toaster do shadcn estão montados; o Sonner tem `closeButton` ligado e o botão de fechar do shadcn fica sempre visível (ver AGENTS.md).

### 9.2 Especificação alvo dos componentes (DESIGN.md)

- **Botão primário:** gradiente cósmico, texto branco, `rounded-xl`, `px-6 py-3`, leve elevação no hover; **secundário:** contorno indigo; **ghost:** texto neutro; **destrutivo:** meteor rose. Altura mínima de 44px; 8px entre ícone e texto.
- **Cards:** brancos com borda `--void-200` e `rounded-2xl` no claro; `--void-900` com borda `--void-700` no escuro; 24px de padding; elevação no hover.
- **Badges:** indigo/teal/amber a 10%, gradiente para premium.
- **Inputs:** `rounded-xl`, `px-4 py-3`, anel de foco indigo a 30%.
- **Navegação:** header de vidro fixo com 68px no desktop; navegação inferior (64px) no mobile.

### 9.3 Componentes de domínio

| Componente | Função |
|---|---|
| `rover/RoverDrawer.tsx` | Gaveta do assistente; renderiza blocos `<rover-card>` dos tipos `credits`, `profile`, `candidatura`, `agency`, `reminder`, `resume`, `task`, `recess`; entrada por voz |
| `kanban/ApplicationCard.tsx`, `KanbanTable.tsx`, `KanbanStats.tsx` | Quadro de candidaturas, visão em tabela e estatísticas |
| `agency/AgencyCard.tsx`, `AgencyMap.tsx`, `AgencyForm.tsx`, `AddAgencyModal.tsx` | Diretório de agências, mapa do Google Maps e cadastro |
| `forms/ResumeAnalysisForm.tsx` | Questionário com dropzone de PDF |
| `AnalysisLoading.tsx` | Estado de carregamento da análise por IA |
| `simulator/TypewriterText.tsx` | Efeito de máquina de escrever nas falas do entrevistador |
| `layout/Header.tsx`, `Footer.tsx`, `CookieConsent.tsx`, `BackendWakeup.tsx` | Estrutura do app |
| `modals/*` | Avaliações, denúncias, lembretes, confirmações de exclusão, edição de agência |

### 9.4 Impressão

O `src/index.css` tem um bloco `@media print` que esconde a estrutura do app e imprime só o `#resume-print-area` em uma página A4 (210 × 297 mm, 15 mm de margem interna, fundo branco).

## 10. Acessibilidade

- Os primitivos do Radix (via shadcn) cuidam de navegação por teclado, gestão de foco e papéis ARIA em diálogos, menus, selects, abas e tooltips.
- Anéis de foco visíveis em botões e inputs (`focus-visible:ring-2`); alguns controles próprios usam `ring-violet-500`.
- O `index.html` declara `lang="pt-BR"`; as imagens do logo têm `alt="Estagionauta"`.
- `aria-label` aparece em vários controles só com ícone, mas a cobertura não é completa.
- Metas do DESIGN.md: contraste WCAG AA (4.5:1), anel de foco indigo de 2px com offset de 2px, alvos de toque de 44 × 44px (os botões padrão do shadcn têm 40px e o `sm` 36px), hierarquia de títulos semântica, todas as funções acessíveis por teclado, textos alternativos com significado.

## 11. Voz e tom

- Do DESIGN.md: aspiracional, confiável, jovem mas profissional, "como um mentor que acredita no seu potencial".
- Do AGENTS.md: textos para o usuário em português (Brasil), código em inglês.
- Do `docs/task.md`: emojis foram removidos de títulos, botões e textos das páginas principais.
- Faça/não faça do DESIGN.md: usar o gradiente cósmico com moderação (no máximo dois por tela), deixar o espaço em branco respirar, manter formulários curtos, fazer os estados de sucesso parecerem uma conquista, nada de preto puro, nada de fontes serifadas, nada de cores fora da paleta.

## 12. Diferenças entre o DESIGN.md e o código

| Área | DESIGN.md | Código hoje |
|---|---|---|
| Tokens de cor | Paleta cósmica em variáveis CSS | Tokens slate do shadcn; cores da marca como classes do Tailwind |
| Cor primária | `--cosmic-indigo` | `--primary` é slate-900 (`#0F172A`) |
| Fontes | Space Grotesk / Inter / JetBrains Mono | Pilha sans do sistema |
| Tema | Escuro como padrão | Claro forçado; toggle não montado |
| Raio | `rounded-xl` em botões/inputs, `rounded-2xl` em cards | `rounded-md` em botões, `rounded-lg` em cards |
| Alvos de toque | Mínimo 44px | 36–44px conforme o tamanho do botão |
| Movimento | Suporte a movimento reduzido, Starfield na landing | Sem regras de movimento reduzido; Starfield não montado |
| Navegação mobile | Barra inferior | Header com menu mobile (Sheet) |
| Header | Vidro fixo, 68px | Vidro fixo, deslocamento de 56px (`pt-14`) |

Um caminho de baixo risco é declarar a paleta do DESIGN.md como variáveis CSS no `src/index.css`, apontar `--primary`, `--ring`, `--destructive` e o token de raio para ela e depois trocar as classes repetidas `from-violet-600 to-indigo-600` por um utilitário de gradiente compartilhado.

## Documentos relacionados

- [DESIGN.md](DESIGN.md) — especificação de origem
- [Arquitetura](architecture.pt-BR.md) · [README](../README.pt-BR.md) · [AGENTS.md](../AGENTS.md)
