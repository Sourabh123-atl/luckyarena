"use client";

import React from "react";
import { Loader2, Send } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function ContactPage() {
  const { toast } = useToast();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Error", description: data.error, type: "error" });
        return;
      }
      toast({
        title: "Inquiry submitted",
        description:
          "Your message has been saved for the LuckyArena support team.",
        type: "success",
      });
      setName("");
      setEmail("");
      setMessage("");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#101010] text-[#F5F0E8]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-2xl flex-1 px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.2em] text-[#D4AF72] uppercase">
          Contact Support
        </p>
        <h1 className="font-display mt-2 text-4xl font-semibold text-[#F5F0E8]">
          Reach the LuckyArena Team
        </h1>
        <Card className="mt-8 p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="c-name" className="mb-1 block text-xs text-[#929292]">
                Name
              </label>
              <Input
                id="c-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="c-email" className="mb-1 block text-xs text-[#929292]">
                Email
              </label>
              <Input
                id="c-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="c-msg" className="mb-1 block text-xs text-[#929292]">
                Message (Sponsorships, CoC Leagues, or API Support)
              </label>
              <Textarea
                id="c-msg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={sending}>
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send Message
            </Button>
          </form>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
