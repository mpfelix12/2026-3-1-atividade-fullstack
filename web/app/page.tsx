"use client";

import React, { useMemo, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Menu,
  MessageSquare,
  Star,
  Home,
  Globe,
  User,
  BarChart2,
  Send,
  LogIn,
  LogOut,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CommentThread } from "@/components/comment-thread";
import {
  INITIAL_POSTS,
  INITIAL_USERS,
  type CommentNode,
  type PostItem,
  type UserAccount,
} from "@/lib/diatinf-data";

type ActiveTab = "home" | "global" | "mine" | "stats" | "profile";

function countCommentsRecursive(comments: CommentNode[]): number {
  return comments.reduce(
    (acc, c) => acc + 1 + countCommentsRecursive(c.replies),
    0
  );
}

function addReplyRecursive(
  comments: CommentNode[],
  targetId: string,
  newReply: CommentNode
): CommentNode[] {
  return comments.map((c) => {
    if (c.id === targetId) {
      return { ...c, replies: [...c.replies, newReply] };
    }
    if (c.replies.length > 0) {
      return {
        ...c,
        replies: addReplyRecursive(c.replies, targetId, newReply),
      };
    }
    return c;
  });
}

function countUserCommentsInTree(
  comments: CommentNode[],
  targetHandle: string,
  postAuthorHandle: string,
  mode: "given" | "received"
): number {
  let total = 0;
  for (const c of comments) {
    if (mode === "given" && c.authorHandle === targetHandle) {
      total += 1;
    }
    if (
      mode === "received" &&
      postAuthorHandle === targetHandle &&
      c.authorHandle !== targetHandle
    ) {
      total += 1;
    }
    total += countUserCommentsInTree(c.replies, targetHandle, postAuthorHandle, mode);
  }
  return total;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "DX"
  );
}

function hydrateCommentNode(raw: any, usersList: UserAccount[]): CommentNode {
  const foundUser = usersList.find(
    (u) => u.handle.toLowerCase() === String(raw.authorHandle || "").toLowerCase()
  );
  const authorName = raw.authorName || foundUser?.name || raw.authorHandle || "@usuario";
  return {
    id: String(raw.id),
    authorName,
    authorHandle: String(raw.authorHandle || "@usuario"),
    authorAvatar: raw.authorAvatar || foundUser?.avatar || getInitials(authorName),
    createdAt: raw.createdAt
      ? new Date(raw.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      : "agora",
    content: String(raw.content || ""),
    replies: Array.isArray(raw.replies)
      ? raw.replies.map((r: any) => hydrateCommentNode(r, usersList))
      : [],
  };
}

function hydratePostItem(raw: any, usersList: UserAccount[]): PostItem {
  const foundUser = usersList.find(
    (u) => u.handle.toLowerCase() === String(raw.authorHandle || "").toLowerCase()
  );
  const authorName = raw.authorName || foundUser?.name || raw.authorHandle || "@usuario";
  return {
    id: String(raw.id),
    authorName,
    authorHandle: String(raw.authorHandle || "@usuario"),
    authorAvatar: raw.authorAvatar || foundUser?.avatar || getInitials(authorName),
    createdAt: raw.createdAt
      ? new Date(raw.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      : "agora",
    content: String(raw.content || ""),
    ratingAvg: Number(raw.ratingAvg ?? 0),
    userRating: raw.userRating,
    comments: Array.isArray(raw.comments)
      ? raw.comments.map((c: any) => hydrateCommentNode(c, usersList))
      : [],
  };
}

export default function DiatinfXPage() {
  const [users, setUsers] = useState<UserAccount[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserAccount>(INITIAL_USERS[0]);
  const [posts, setPosts] = useState<PostItem[]>(INITIAL_POSTS);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/posts`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Falha ao carregar posts"))))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        setPosts(data.map((item: any) => hydratePostItem(item, users)));
      })
      .catch(() => {
        // Mantém os dados iniciais em caso de falha de rede
      });
    return () => {
      active = false;
    };
  }, []);


  const [activeTab, setActiveTab] = useState<ActiveTab>("global");
  const [selectedProfileHandle, setSelectedProfileHandle] = useState<string>(
    INITIAL_USERS[0].handle
  );

  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [showComposer, setShowComposer] = useState(false);
  const [newPostText, setNewPostText] = useState("");

  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(
    "post-1"
  );
  const [quickCommentByPost, setQuickCommentByPost] = useState<Record<string, string>>(
    {}
  );
  const [openRatingPostId, setOpenRatingPostId] = useState<string | null>(null);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authHandle, setAuthHandle] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeTab === "mine" && post.authorHandle !== currentUser.handle) {
        return false;
      }
      if (activeTab === "profile" && post.authorHandle !== selectedProfileHandle) {
        return false;
      }
      if (!q) return true;
      return (
        post.content.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.authorHandle.toLowerCase().includes(q)
      );
    });
  }, [posts, activeTab, currentUser.handle, selectedProfileHandle, searchQuery]);

  const statsMostCommentedByMe = useMemo(() => {
    return users
      .map((u) => {
        let count = 0;
        for (const p of posts) {
          count += countUserCommentsInTree(p.comments, currentUser.handle, p.authorHandle, "given");
        }
        const byTarget = posts.reduce((acc, p) => {
          if (p.authorHandle !== u.handle) return acc;
          const sumForAuthor = (list: CommentNode[]): number =>
            list.reduce(
              (s, c) =>
                s +
                (c.authorHandle === currentUser.handle ? 1 : 0) +
                sumForAuthor(c.replies),
              0
            );
          return acc + sumForAuthor(p.comments);
        }, 0);
        return { user: u, count: u.handle === currentUser.handle ? count : byTarget };
      })
      .filter((item) => item.user.handle !== currentUser.handle)
      .sort((a, b) => b.count - a.count);
  }, [users, posts, currentUser.handle]);

  const statsWhoCommentsMe = useMemo(() => {
    return users
      .filter((u) => u.handle !== currentUser.handle)
      .map((u) => {
        const count = posts.reduce((acc, p) => {
          if (p.authorHandle !== currentUser.handle) return acc;
          const sumByCommenter = (list: CommentNode[]): number =>
            list.reduce(
              (s, c) =>
                s +
                (c.authorHandle === u.handle ? 1 : 0) +
                sumByCommenter(c.replies),
              0
            );
          return acc + sumByCommenter(p.comments);
        }, 0);
        return { user: u, count };
      })
      .sort((a, b) => b.count - a.count);
  }, [users, posts, currentUser.handle]);

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPostText.trim();
    if (!trimmed) return;

    const created: PostItem = {
      id: `post-${Date.now()}`,
      authorName: currentUser.name,
      authorHandle: currentUser.handle,
      authorAvatar: currentUser.avatar,
      bio: currentUser.bio,
      createdAt: "agora",
      content: trimmed,
      ratingAvg: 0,
      comments: [],
    };

    setPosts((prev) => [created, ...prev]);
    setNewPostText("");
    setShowComposer(false);
    setActiveTab("global");
  };

  const handleAddRootComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (quickCommentByPost[postId] || "").trim();
    if (!text) return;

    let newComment: CommentNode = {
      id: `c-${Date.now()}`,
      authorName: currentUser.name,
      authorHandle: currentUser.handle,
      authorAvatar: currentUser.avatar,
      createdAt: "agora",
      content: text,
      replies: [],
    };

    try {
      const res = await fetch(`${API_BASE}/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorHandle: currentUser.handle,
          content: text,
        }),
      });
      if (res.ok) {
        const rawComment = await res.json();
        newComment = hydrateCommentNode(rawComment, users);
      }
    } catch {}

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
      )
    );
    setQuickCommentByPost((prev) => ({ ...prev, [postId]: "" }));
    setExpandedCommentsPostId(postId);
  };

  const handleAddNestedReply = async (
    postId: string,
    parentCommentId: string,
    text: string
  ) => {
    let newReply: CommentNode = {
      id: `r-${Date.now()}`,
      authorName: currentUser.name,
      authorHandle: currentUser.handle,
      authorAvatar: currentUser.avatar,
      createdAt: "agora",
      content: text,
      replies: [],
    };

    try {
      const res = await fetch(`${API_BASE}/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorHandle: currentUser.handle,
          content: text,
          parentCommentId: Number(parentCommentId) || parentCommentId,
        }),
      });
      if (res.ok) {
        const rawReply = await res.json();
        newReply = hydrateCommentNode(rawReply, users);
      }
    } catch {}

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, comments: addReplyRecursive(p.comments, parentCommentId, newReply) }
          : p
      )
    );
  };

  const handleRatePost = async (postId: string, stars: 1 | 2 | 3) => {
    let serverAvg: number | null = null;
    try {
      const res = await fetch(`${API_BASE}/api/posts/${postId}/ratings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userHandle: currentUser.handle,
          stars,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.ratingAvg === "number") {
          serverAvg = data.ratingAvg;
        }
      }
    } catch {}

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextAvg =
          serverAvg !== null
            ? serverAvg
            : p.ratingAvg === 0
            ? stars
            : Number(((p.ratingAvg + stars) / 2).toFixed(1));
        return { ...p, userRating: stars, ratingAvg: nextAvg };
      })
    );
    setOpenRatingPostId(null);
  };

  const openPublicProfile = (handle: string) => {
    setSelectedProfileHandle(handle);
    setActiveTab("profile");
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const cleanHandle = authHandle.trim().startsWith("@")
      ? authHandle.trim().toLowerCase()
      : `@${authHandle.trim().toLowerCase()}`;

    if (!cleanHandle || cleanHandle === "@" || !authPassword.trim()) {
      setAuthError("Informe o nome de usuário e a senha.");
      return;
    }

    if (authMode === "login") {
      const found = users.find(
        (u) => u.handle.toLowerCase() === cleanHandle && u.password === authPassword
      );
      if (!found) {
        setAuthError("Usuário ou senha inválidos. (Dica: @joaosouza / senha 123)");
        return;
      }
      setCurrentUser(found);
      setShowAuthModal(false);
      setAuthHandle("");
      setAuthPassword("");
    } else {
      const displayName = authName.trim() || cleanHandle.replace("@", "");
      const initials = displayName
        .split(" ")
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "DX";

      const exists = users.some((u) => u.handle.toLowerCase() === cleanHandle);
      if (exists) {
        setAuthError("Esse nome de usuário já está em uso.");
        return;
      }

      const createdUser: UserAccount = {
        name: displayName,
        handle: cleanHandle,
        avatar: initials,
        bio: "Novo membro da comunidade DIATINF X • IFRN.",
        password: authPassword,
      };

      setUsers((prev) => [...prev, createdUser]);
      setCurrentUser(createdUser);
      setShowAuthModal(false);
      setAuthName("");
      setAuthHandle("");
      setAuthPassword("");
    }
  };

  const viewedProfile =
    users.find((u) => u.handle === selectedProfileHandle) || currentUser;

  const sectionTitle =
    activeTab === "mine"
      ? "Meus Posts"
      : activeTab === "stats"
      ? "Social Stats"
      : activeTab === "profile"
      ? `Perfil • ${viewedProfile.name}`
      : activeTab === "home"
      ? "Home"
      : "Feed Global";

  return (
    <div className="min-h-screen flex flex-col bg-[#F9EBC2] text-[#0C3453]">
      {/* Cabeçalho superior */}
      <header className="sticky top-0 z-30 bg-[#0C3453] text-white border-b-2 border-[#CE701B] shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab("global");
                setSearchQuery("");
              }}
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#FDC616] shrink-0 cursor-pointer"
            >
              Diatinf X
            </button>

            <button
              type="button"
              onClick={() => openPublicProfile(currentUser.handle)}
              className="hidden sm:flex items-center gap-2 rounded-full bg-[#FDC616] text-[#0C3453] px-3 py-1 text-xs font-bold hover:brightness-95 transition cursor-pointer"
            >
              <Avatar className="h-6 w-6 bg-[#0C3453] text-[#FDC616] text-[10px]">
                <AvatarFallback className="bg-[#0C3453] text-[#FDC616]">
                  {currentUser.avatar}
                </AvatarFallback>
              </Avatar>
              <span className="truncate max-w-[160px]">
                {currentUser.name} ({currentUser.handle})
              </span>
            </button>
          </div>

          {/* Barra de pesquisa no desktop */}
          <div className="hidden md:flex items-center flex-1 max-w-md bg-white rounded-md overflow-hidden border border-[#CE701B]">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="border-0 rounded-none h-9 text-sm text-[#0C3453] focus-visible:ring-0"
            />
            <button
              type="button"
              aria-label="Pesquisar"
              className="h-9 px-3 bg-[#F1881D] hover:bg-[#CE701B] text-white flex items-center justify-center cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          {/* Ações à direita */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              aria-label="Alternar pesquisa"
              onClick={() => setShowSearchBar((prev) => !prev)}
              className="md:hidden h-9 w-9 rounded-md bg-[#F1881D] hover:bg-[#CE701B] text-white flex items-center justify-center cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Nova publicação"
              onClick={() => setShowComposer((prev) => !prev)}
              className="h-9 w-9 rounded-md bg-[#F1881D] hover:bg-[#CE701B] text-white flex items-center justify-center cursor-pointer"
            >
              <Plus className="h-5 w-5" />
            </button>

            <button
              type="button"
              aria-label="Entrar ou trocar conta"
              onClick={() => {
                setAuthError("");
                setShowAuthModal(true);
              }}
              className="h-9 px-2.5 rounded-md bg-[#A4BCCC] hover:bg-[#FDC616] text-[#0C3453] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">Conta</span>
            </button>

            <button
              type="button"
              aria-label="Menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="h-9 w-9 rounded-md hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-barra mobile de usuário e busca */}
        <div className="sm:hidden bg-[#09273E] px-3 py-1.5 flex items-center justify-between text-xs border-t border-white/10">
          <button
            type="button"
            onClick={() => openPublicProfile(currentUser.handle)}
            className="flex items-center gap-2 font-semibold text-[#F9EBC2] cursor-pointer"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FDC616] text-[#0C3453] text-[10px] font-bold">
              {currentUser.avatar}
            </span>
            <span>
              {currentUser.name}{" "}
              <span className="text-[#A4BCCC]">{currentUser.handle}</span>
            </span>
          </button>
          <span className="text-[11px] text-[#FDC616] font-medium">IFRN • POS</span>
        </div>

        {showSearchBar && (
          <div className="md:hidden bg-[#0C3453] px-3 py-2 border-t border-white/10">
            <div className="flex items-center bg-white rounded-md overflow-hidden">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar posts, usuários ou #hashtags..."
                className="border-0 rounded-none h-9 text-sm text-[#0C3453] focus-visible:ring-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="px-2 text-[#3B5B73] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Menu suspenso rápido */}
        {mobileMenuOpen && (
          <div className="bg-[#0C3453] border-t border-white/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-2">
              {users.map((u) => (
                <button
                  key={u.handle}
                  type="button"
                  onClick={() => {
                    openPublicProfile(u.handle);
                    setMobileMenuOpen(false);
                  }}
                  className="px-2.5 py-1 rounded bg-[#A4BCCC] text-[#0C3453] font-semibold hover:bg-[#FDC616] cursor-pointer"
                >
                  Perfil {u.handle}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setShowAuthModal(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#CE701B] text-white font-semibold cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Trocar usuário
            </button>
          </div>
        )}
      </header>

      {/* Corpo principal em 3 colunas no desktop e 1 coluna no mobile */}
      <div className="flex-1 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-4 px-0 sm:px-4 pt-3 pb-20 lg:pb-6">
        {/* Coluna esquerda (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-3">
          <Button
            type="button"
            onClick={() => setShowComposer((prev) => !prev)}
            className="w-full justify-start gap-2 h-11 bg-[#F1881D] hover:bg-[#CE701B] text-white font-bold text-sm shadow cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            [NOVO POST]
          </Button>

          <Button
            type="button"
            onClick={() => setActiveTab(activeTab === "mine" ? "global" : "mine")}
            className={`w-full justify-start gap-2 h-11 font-bold text-sm shadow cursor-pointer ${
              activeTab === "mine"
                ? "bg-[#0C3453] text-[#FDC616] hover:bg-[#09273E]"
                : "bg-[#F1881D] hover:bg-[#CE701B] text-white"
            }`}
          >
            <User className="h-4 w-4" />
            [MEUS POSTS]
          </Button>

          <Card className="bg-[#FFFDF7] border-[#D9C48E] mt-1">
            <CardContent className="p-3 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#CE701B]">
                Perfis Públicos
              </p>
              {users.map((u) => (
                <button
                  key={u.handle}
                  type="button"
                  onClick={() => openPublicProfile(u.handle)}
                  className="w-full flex items-center gap-2 text-left p-1.5 rounded hover:bg-[#F9EBC2] transition cursor-pointer"
                >
                  <Avatar className="h-7 w-7 bg-[#0C3453] text-[#F9EBC2] text-xs">
                    <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                      {u.avatar}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0C3453] truncate">
                      {u.name}
                    </p>
                    <p className="text-[11px] text-[#3B5B73] truncate">
                      {u.handle}
                    </p>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        </aside>

        {/* Coluna central: Feed / Perfil / Social Stats */}
        <main className="lg:col-span-6 px-3 sm:px-0 space-y-3">
          {/* Caixa de nova publicação */}
          {showComposer && (
            <Card className="bg-[#FFFDF7] border-2 border-[#F1881D] shadow-sm">
              <CardContent className="p-3.5">
                <form onSubmit={handleCreatePost} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0C3453]">
                      Publicar como {currentUser.name} ({currentUser.handle})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowComposer(false)}
                      className="text-xs text-[#3B5B73] hover:text-[#0C3453] cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                  <Textarea
                    value={newPostText}
                    onChange={(e) => setNewPostText(e.target.value)}
                    maxLength={280}
                    rows={3}
                    placeholder="Escreva uma publicação apenas em texto (até 280 caracteres)..."
                    className="bg-[#F9EBC2]/50 border-[#D9C48E] text-sm text-[#0C3453]"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#3B5B73]">
                      {newPostText.length}/280 caracteres • Somente texto
                    </span>
                    <Button
                      type="submit"
                      className="bg-[#F1881D] hover:bg-[#CE701B] text-white font-bold text-xs cursor-pointer"
                    >
                      Publicar
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Cabeçalho de perfil público quando selecionado */}
          {activeTab === "profile" && (
            <Card className="bg-[#FFFDF7] border-2 border-[#0C3453]">
              <CardContent className="p-4 flex items-start gap-3">
                <Avatar className="h-12 w-12 bg-[#0C3453] text-[#FDC616] font-bold">
                  <AvatarFallback className="bg-[#0C3453] text-[#FDC616]">
                    {viewedProfile.avatar}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-[#0C3453]">
                        {viewedProfile.name}
                      </h2>
                      <p className="text-xs text-[#3B5B73]">
                        {viewedProfile.handle}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setActiveTab("global")}
                      className="bg-[#A4BCCC] hover:bg-[#FDC616] text-[#0C3453] text-xs font-bold cursor-pointer"
                    >
                      Voltar ao Feed
                    </Button>
                  </div>
                  <p className="mt-2 text-sm text-[#0C3453]">{viewedProfile.bio}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Aba Social Stats (visível no mobile ou quando aba stats estiver ativa) */}
          {activeTab === "stats" ? (
            <div className="space-y-4 bg-[#A4BCCC]/60 rounded-xl p-3.5 border border-[#7F9DAE]">
              <div className="flex items-center justify-between border-b-2 border-[#0C3453] pb-2">
                <span className="text-xs font-bold uppercase text-[#0C3453]">
                  Social Stats
                </span>
                <span className="text-xs font-bold uppercase text-[#0C3453] border-b-2 border-[#F1881D] -mb-[10px] pb-2">
                  Interações
                </span>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#0C3453] mb-2">
                  Quem você mais comenta
                </h2>
                <div className="space-y-2">
                  {statsMostCommentedByMe.map(({ user, count }) => (
                    <button
                      key={user.handle}
                      type="button"
                      onClick={() => openPublicProfile(user.handle)}
                      className="w-full flex items-center justify-between bg-[#FFFDF7]/85 hover:bg-white rounded-lg px-3 py-2 text-left transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="h-7 w-7 bg-[#0C3453] text-[#F9EBC2] text-xs">
                          <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                            {user.avatar}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-semibold text-[#0C3453] truncate">
                          {user.name}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0C3453]">
                        <MessageSquare className="h-3.5 w-3.5 text-[#CE701B]" />
                        {count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#0C3453] mb-2">
                  Quem mais te comenta
                </h2>
                <div className="space-y-2">
                  {statsWhoCommentsMe.map(({ user, count }) => (
                    <button
                      key={user.handle}
                      type="button"
                      onClick={() => openPublicProfile(user.handle)}
                      className="w-full flex items-center justify-between bg-[#FFFDF7]/85 hover:bg-white rounded-lg px-3 py-2 text-left transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="h-7 w-7 bg-[#0C3453] text-[#F9EBC2] text-xs">
                          <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                            {user.avatar}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-semibold text-[#0C3453] truncate">
                          {user.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#CE701B]">
                        {count} {count === 1 ? "comentário" : "comentários"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-extrabold text-[#0C3453]">
                  {sectionTitle}
                </h1>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-xs font-semibold text-[#CE701B] hover:underline cursor-pointer"
                  >
                    Limpar busca (&ldquo;{searchQuery}&rdquo;)
                  </button>
                )}
              </div>

              {visiblePosts.length === 0 ? (
                <Card className="bg-[#FFFDF7] border-[#D9C48E]">
                  <CardContent className="p-6 text-center text-sm text-[#3B5B73]">
                    Nenhuma publicação encontrada para este filtro.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {visiblePosts.map((post) => {
                    const totalComments = countCommentsRecursive(post.comments);
                    const isCommentsOpen = expandedCommentsPostId === post.id;
                    const isRatingOpen = openRatingPostId === post.id;

                    return (
                      <Card
                        key={post.id}
                        className="bg-[#FFFDF7] border border-[#D9C48E] shadow-sm"
                      >
                        <CardContent className="p-3.5 sm:p-4">
                          {/* Cabeçalho da publicação */}
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openPublicProfile(post.authorHandle)}
                              className="flex items-center gap-2.5 text-left group cursor-pointer"
                            >
                              <Avatar className="h-9 w-9 bg-[#0C3453] text-[#F9EBC2] text-xs font-bold">
                                <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                                  {post.authorAvatar}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-bold text-[#0C3453] group-hover:text-[#CE701B] leading-tight">
                                  {post.authorName}
                                </p>
                                <p className="text-xs text-[#3B5B73] leading-tight">
                                  {post.authorHandle}
                                </p>
                              </div>
                            </button>
                            <span className="text-xs text-[#3B5B73] shrink-0">
                              {post.createdAt}
                            </span>
                          </div>

                          {/* Texto da publicação */}
                          <p className="mt-2.5 text-sm sm:text-[15px] text-[#0C3453] leading-relaxed whitespace-pre-line">
                            {post.content}
                          </p>

                          {/* Ações: Comentar e Avaliar (1 a 3 estrelas) */}
                          <div className="mt-3 pt-2.5 border-t border-[#F2E2B3] flex flex-wrap items-center justify-between gap-2 relative">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCommentsPostId(
                                  isCommentsOpen ? null : post.id
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-md bg-[#F9EBC2] hover:bg-[#F2E2B3] text-[#0C3453] px-2.5 py-1.5 text-xs font-bold border border-[#D9C48E] cursor-pointer"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-[#0C3453]" />
                              Comentar ({totalComments})
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenRatingPostId(isRatingOpen ? null : post.id)
                                }
                                className="inline-flex items-center gap-1 rounded-md bg-[#F9EBC2] hover:bg-[#FDC616]/40 text-[#0C3453] px-2.5 py-1.5 text-xs font-bold border border-[#D9C48E] cursor-pointer"
                              >
                                <Star className="h-3.5 w-3.5 fill-[#FDC616] text-[#CE701B]" />
                                Avaliar ({post.ratingAvg.toFixed(1)})
                              </button>

                              {([1, 2, 3] as const).map((starValue) => {
                                const active = (post.userRating || 0) >= starValue;
                                return (
                                  <button
                                    key={starValue}
                                    type="button"
                                    onClick={() => handleRatePost(post.id, starValue)}
                                    title={`Avaliar com ${starValue} ${
                                      starValue === 1 ? "estrela" : "estrelas"
                                    }`}
                                    className={`hidden sm:inline-flex items-center gap-0.5 px-1.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                                      active
                                        ? "bg-[#FDC616]/30 border-[#CE701B] text-[#0C3453]"
                                        : "bg-[#FFFDF7] border-[#D9C48E] text-[#3B5B73]"
                                    }`}
                                  >
                                    {starValue}
                                    <Star
                                      className={`h-3 w-3 ${
                                        active
                                          ? "fill-[#FDC616] text-[#CE701B]"
                                          : "text-[#3B5B73]"
                                      }`}
                                    />
                                  </button>
                                );
                              })}
                            </div>

                            {/* Popover de 1 a 3 estrelas no mobile / ao clicar em Avaliar */}
                            {isRatingOpen && (
                              <div className="w-full sm:w-auto mt-1 sm:mt-0 flex items-center justify-between sm:justify-end gap-2 bg-[#FFFDF7] border border-[#CE701B] rounded-lg p-2 shadow-md">
                                <span className="text-xs font-bold text-[#0C3453]">
                                  Nota (1–3):
                                </span>
                                <div className="flex items-center gap-1">
                                  {([1, 2, 3] as const).map((n) => (
                                    <button
                                      key={n}
                                      type="button"
                                      onClick={() => handleRatePost(post.id, n)}
                                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#F9EBC2] hover:bg-[#FDC616] text-xs font-extrabold text-[#0C3453] cursor-pointer"
                                    >
                                      {n}
                                      <Star className="h-3.5 w-3.5 fill-[#FDC616] text-[#CE701B]" />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Campo rápido para comentar */}
                          <form
                            onSubmit={(e) => handleAddRootComment(e, post.id)}
                            className="mt-2.5 flex items-center gap-2"
                          >
                            <Input
                              value={quickCommentByPost[post.id] || ""}
                              onChange={(e) =>
                                setQuickCommentByPost((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                              placeholder="Escreva um comentário..."
                              className="h-8 bg-[#F9EBC2]/60 border-[#D9C48E] text-xs text-[#0C3453]"
                            />
                            <button
                              type="submit"
                              className="h-8 px-2.5 rounded-md bg-[#F9EBC2] hover:bg-[#F1881D] text-[#0C3453] hover:text-white border border-[#D9C48E] text-xs font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                            >
                              <span>[Publicar]</span>
                              <Send className="h-3 w-3" />
                            </button>
                          </form>

                          {/* Árvore de comentários e respostas encadeadas */}
                          {isCommentsOpen && (
                            <CommentThread
                              comments={post.comments}
                              onAddReply={(commentId, text) =>
                                handleAddNestedReply(post.id, commentId, text)
                              }
                            />
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>

        {/* Coluna direita (Desktop): Social Stats */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="bg-[#A4BCCC] rounded-xl p-3.5 border border-[#7F9DAE] space-y-4 sticky top-20">
            <div>
              <h2 className="text-sm font-extrabold text-[#0C3453] mb-2">
                Quem você mais comenta
              </h2>
              <div className="space-y-1.5">
                {statsMostCommentedByMe.map(({ user, count }) => (
                  <button
                    key={user.handle}
                    type="button"
                    onClick={() => openPublicProfile(user.handle)}
                    className="w-full flex items-center justify-between bg-[#FFFDF7]/85 hover:bg-white rounded-md px-2.5 py-1.5 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar className="h-6 w-6 bg-[#0C3453] text-[#F9EBC2] text-[10px]">
                        <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                          {user.avatar}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs font-semibold text-[#0C3453] truncate">
                        {user.name}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0C3453]">
                      <MessageSquare className="h-3 w-3 text-[#CE701B]" />
                      {count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-[#0C3453] mb-2">
                Quem mais te comenta
              </h2>
              <div className="space-y-1.5">
                {statsWhoCommentsMe.map(({ user }) => (
                  <button
                    key={user.handle}
                    type="button"
                    onClick={() => openPublicProfile(user.handle)}
                    className="w-full flex items-center gap-2 bg-[#FFFDF7]/85 hover:bg-white rounded-md px-2.5 py-1.5 text-left transition cursor-pointer"
                  >
                    <Avatar className="h-6 w-6 bg-[#0C3453] text-[#F9EBC2] text-[10px]">
                      <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                        {user.avatar}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-semibold text-[#0C3453] truncate">
                      {user.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Barra inferior de navegação Mobile First */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0C3453] border-t border-[#CE701B] grid grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("home")}
          className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
            activeTab === "home"
              ? "bg-[#F1881D] text-white"
              : "text-[#F9EBC2] hover:bg-white/10"
          }`}
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("global")}
          className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
            activeTab === "global"
              ? "bg-[#F1881D] text-white"
              : "text-[#F9EBC2] hover:bg-white/10"
          }`}
        >
          <Globe className="h-4 w-4" />
          <span>Global Feed</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("mine")}
          className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
            activeTab === "mine"
              ? "bg-[#F1881D] text-white"
              : "text-[#F9EBC2] hover:bg-white/10"
          }`}
        >
          <User className="h-4 w-4" />
          <span>Meus Posts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("stats")}
          className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
            activeTab === "stats"
              ? "bg-[#F1881D] text-white"
              : "text-[#F9EBC2] hover:bg-white/10"
          }`}
        >
          <BarChart2 className="h-4 w-4" />
          <span>Social Stats</span>
        </button>
      </nav>

      {/* Modal de autenticação (nome de usuário e senha) */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-[#FFFDF7] border-2 border-[#0C3453]">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#D9C48E] pb-2">
                <h2 className="text-base font-extrabold text-[#0C3453]">
                  {authMode === "login"
                    ? "Entrar no DIATINF X"
                    : "Criar conta no DIATINF X"}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(false)}
                  className="text-[#3B5B73] hover:text-[#0C3453] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                  }}
                  className={`flex-1 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    authMode === "login"
                      ? "bg-[#0C3453] text-[#FDC616]"
                      : "bg-[#F9EBC2] text-[#0C3453]"
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError("");
                  }}
                  className={`flex-1 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    authMode === "register"
                      ? "bg-[#0C3453] text-[#FDC616]"
                      : "bg-[#F9EBC2] text-[#0C3453]"
                  }`}
                >
                  Cadastrar
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                {authMode === "register" && (
                  <div>
                    <label className="block text-xs font-bold text-[#0C3453] mb-1">
                      Nome de exibição
                    </label>
                    <Input
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Ex.: Ana Clara"
                      className="bg-[#F9EBC2]/60 border-[#D9C48E] text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0C3453] mb-1">
                    Nome de usuário (@handle)
                  </label>
                  <Input
                    value={authHandle}
                    onChange={(e) => setAuthHandle(e.target.value)}
                    placeholder="Ex.: @joaosouza ou joaosouza"
                    className="bg-[#F9EBC2]/60 border-[#D9C48E] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0C3453] mb-1">
                    Senha
                  </label>
                  <Input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Digite sua senha (ex.: 123)"
                    className="bg-[#F9EBC2]/60 border-[#D9C48E] text-sm"
                  />
                </div>

                {authError && (
                  <p className="text-xs font-semibold text-[#CE701B]">
                    {authError}
                  </p>
                )}

                <Button
                  type="submit"
                  className="w-full bg-[#F1881D] hover:bg-[#CE701B] text-white font-bold cursor-pointer"
                >
                  {authMode === "login" ? "Entrar" : "Criar conta e entrar"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
