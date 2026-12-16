"use client";

import React, { useState } from "react";
import { CornerDownRight, Send } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CommentNode } from "@/lib/diatinf-data";

interface CommentThreadProps {
  comments: CommentNode[];
  onAddReply: (parentCommentId: string, text: string) => void;
  depth?: number;
}

export function CommentThread({
  comments,
  onAddReply,
  depth = 0,
}: CommentThreadProps) {
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  if (comments.length === 0) return null;

  const handleSubmitReply = (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onAddReply(commentId, trimmed);
    setReplyText("");
    setReplyingToId(null);
  };

  return (
    <div className={depth > 0 ? "ml-4 mt-2 pl-3 border-l-2 border-[#A4BCCC]" : "mt-2 space-y-2"}>
      {comments.map((comment) => {
        const isReplying = replyingToId === comment.id;
        return (
          <div
            key={comment.id}
            className="rounded-lg bg-[#FFFDF7] border border-[#D9C48E] p-2.5 text-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar className="h-6 w-6 bg-[#0C3453] text-[#F9EBC2] text-[10px] font-bold">
                  <AvatarFallback className="bg-[#0C3453] text-[#F9EBC2]">
                    {comment.authorAvatar}
                  </AvatarFallback>
                </Avatar>
                <span className="font-semibold text-[#0C3453] truncate">
                  {comment.authorName}
                </span>
                <span className="text-xs text-[#3B5B73] truncate">
                  {comment.authorHandle}
                </span>
              </div>
              <span className="text-xs text-[#3B5B73] shrink-0">
                {comment.createdAt}
              </span>
            </div>

            <p className="mt-1.5 text-[#0C3453] leading-snug">{comment.content}</p>

            <div className="mt-1.5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setReplyingToId(isReplying ? null : comment.id);
                  setReplyText("");
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#CE701B] hover:underline cursor-pointer"
              >
                <CornerDownRight className="h-3.5 w-3.5" />
                {isReplying ? "Cancelar" : "Responder"}
              </button>
            </div>

            {isReplying && (
              <form
                onSubmit={(e) => handleSubmitReply(e, comment.id)}
                className="mt-2 flex items-center gap-2"
              >
                <Input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Responder a ${comment.authorHandle}...`}
                  className="h-8 bg-[#F9EBC2]/60 border-[#D9C48E] text-xs text-[#0C3453]"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 bg-[#F1881D] hover:bg-[#CE701B] text-white px-2.5 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            )}

            {comment.replies.length > 0 && (
              <CommentThread
                comments={comment.replies}
                onAddReply={onAddReply}
                depth={depth + 1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
