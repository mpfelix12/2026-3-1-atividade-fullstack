export interface CommentNode {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  createdAt: string;
  content: string;
  replies: CommentNode[];
}

export interface PostItem {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  bio: string;
  createdAt: string;
  content: string;
  ratingAvg: number;
  userRating?: 1 | 2 | 3;
  comments: CommentNode[];
}

export interface UserAccount {
  name: string;
  handle: string;
  avatar: string;
  bio: string;
  password: string;
}

export const INITIAL_USERS: UserAccount[] = [
  {
    name: "João Souza",
    handle: "@joaosouza",
    avatar: "JS",
    bio: "Estudante de TADS no IFRN DIATINF • Programação Orientada a Serviços.",
    password: "123",
  },
  {
    name: "Maria Silva",
    handle: "@mariasilda",
    avatar: "MS",
    bio: "Design de interfaces, arquitetura web e projetos acadêmicos no IFRN.",
    password: "123",
  },
  {
    name: "Carlos Costa",
    handle: "@carloscosta",
    avatar: "CC",
    bio: "Backend Node.js, APIs RESTful e PostgreSQL em desenvolvimento.",
    password: "123",
  },
  {
    name: "Pedro Lima",
    handle: "@pedrolima",
    avatar: "PL",
    bio: "Desenvolvedor fullstack explorando Next.js e microsserviços.",
    password: "123",
  },
];

export const INITIAL_POSTS: PostItem[] = [
  {
    id: "post-1",
    authorName: "Maria Silva",
    authorHandle: "@mariasilda",
    authorAvatar: "MS",
    bio: "Design de interfaces, arquitetura web e projetos acadêmicos no IFRN.",
    createdAt: "2m",
    content:
      "Acordando com uma ideia incrível para um novo projeto de design. #criatividade",
    ratingAvg: 2.5,
    userRating: 2,
    comments: [
      {
        id: "c-1",
        authorName: "Pedro Lima",
        authorHandle: "@pedrolima",
        authorAvatar: "PL",
        createdAt: "1m",
        content: "Sensacional, Maria! Quero ver.",
        replies: [
          {
            id: "c-1-1",
            authorName: "Maria Silva",
            authorHandle: "@mariasilda",
            authorAvatar: "MS",
            createdAt: "agora",
            content: "Valeu, Pedro! Vou publicar o rascunho ainda hoje.",
            replies: [],
          },
        ],
      },
      {
        id: "c-2",
        authorName: "João Souza",
        authorHandle: "@joaosouza",
        authorAvatar: "JS",
        createdAt: "1m",
        content: "A paleta ficou bem marcante para o DIATINF X.",
        replies: [],
      },
    ],
  },
  {
    id: "post-2",
    authorName: "Carlos Costa",
    authorHandle: "@carloscosta",
    authorAvatar: "CC",
    bio: "Backend Node.js, APIs RESTful e PostgreSQL em desenvolvimento.",
    createdAt: "15m",
    content: "Alguém mais com problemas no deploy hoje? #devlife",
    ratingAvg: 1.5,
    comments: [
      {
        id: "c-3",
        authorName: "João Souza",
        authorHandle: "@joaosouza",
        authorAvatar: "JS",
        createdAt: "10m",
        content: "Confere as variáveis de ambiente e a porta do serviço!",
        replies: [],
      },
    ],
  },
  {
    id: "post-3",
    authorName: "João Souza",
    authorHandle: "@joaosouza",
    authorAvatar: "JS",
    bio: "Estudante de TADS no IFRN DIATINF • Programação Orientada a Serviços.",
    createdAt: "32m",
    content:
      "Subindo o layout mobile-first do DIATINF X no Codespaces para a disciplina de POS. #ifrn #diatinf",
    ratingAvg: 3.0,
    userRating: 3,
    comments: [],
  },
];
