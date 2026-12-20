"use client";

import { useState } from "react";
import { Mail, Unplug, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { disconnectGmail, getGmailConnectUrl } from "@/lib/api";

interface GmailConnectCardProps {
  connected: boolean;
  onStatusChange: (connected: boolean) => void;
}

export function GmailConnectCard({
  connected,
  onStatusChange,
}: GmailConnectCardProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleConnect() {
    setLoading(true);
    setError("");
    try {
      const { auth_url } = await getGmailConnectUrl();
      window.location.href = auth_url;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start Google OAuth flow."
      );
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    setLoading(true);
    setError("");
    try {
      await disconnectGmail();
      onStatusChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not disconnect Gmail."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-500" />
            <CardTitle className="text-base">Gmail Integration</CardTitle>
            <Badge variant={connected ? "green" : "outline"}>
              {connected ? "Connected" : "Not Connected"}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Connect your Gmail account via Google OAuth 2.0 to save drafts and
            send approved emails.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2">
          {connected ? (
            <Button
              variant="outline"
              onClick={handleDisconnect}
              disabled={loading}
            >
              <Unplug className="h-4 w-4" />
              {loading ? "Disconnecting..." : "Disconnect Gmail"}
            </Button>
          ) : (
            <Button onClick={handleConnect} disabled={loading}>
              <Link2 className="h-4 w-4" />
              {loading ? "Redirecting..." : "Connect Gmail Account"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
