import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Mail } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/lib/role-context";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type UserNotification = {
  id: string;
  intervention_id: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

export function NotificationBell() {
  const navigate = useNavigate();
  const { role } = useRole();
  const queryClient = useQueryClient();

  const notificationsQuery = useQuery({
    queryKey: ["user-notifications"],
    queryFn: async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Session expirée.");
      const [listResult, unreadResult] = await Promise.all([
        supabase.from("user_notifications")
          .select("id,intervention_id,title,body,created_at,read_at")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase.from("user_notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null),
      ]);
      if (listResult.error) throw listResult.error;
      if (unreadResult.error) throw unreadResult.error;
      return {
        userId: authData.user.id,
        items: (listResult.data ?? []) as UserNotification[],
        unreadCount: unreadResult.count ?? 0,
      };
    },
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const userId = notificationsQuery.data?.userId;
    if (!userId) return;
    const channel = supabase
      .channel(`user-notifications:${userId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "user_notifications",
        filter: `recipient_id=eq.${userId}`,
      }, () => {
        void queryClient.invalidateQueries({ queryKey: ["user-notifications"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [notificationsQuery.data?.userId, queryClient]);

  const emailPreferencesQuery = useQuery({
    queryKey: ["user-notification-email-preferences"],
    queryFn: async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Session expirée.");
      const { data, error } = await supabase.from("user_notification_preferences")
        .select("email_enabled").eq("user_id", authData.user.id).maybeSingle();
      if (error) throw error;
      return { userId: authData.user.id, emailEnabled: data?.email_enabled ?? false };
    },
    staleTime: 30_000,
  });

  const emailPreferenceMutation = useMutation({
    mutationFn: async (emailEnabled: boolean) => {
      const userId = emailPreferencesQuery.data?.userId;
      if (!userId) throw new Error("Profil utilisateur indisponible.");
      const { error } = await supabase.from("user_notification_preferences").upsert({
        user_id: userId,
        email_enabled: emailEnabled,
      }, { onConflict: "user_id" });
      if (error) throw error;
      return emailEnabled;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user-notification-email-preferences"] }),
  });

  const emailQueueSummaryQuery = useQuery({
    queryKey: ["notification-email-queue-summary"],
    enabled: role === "admin" || role === "secretaire",
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_notification_email_queue_summary");
      if (error) throw error;
      return data as {
        pending: number; processing: number; sent: number; failed: number;
        skipped: number; stale_processing: number; exhausted: number;
      };
    },
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  });

  const sendEmailsMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("send-notification-emails", { body: {} });
      if (error) throw error;
      if (data?.error) throw new Error(String(data.error));
      return data as { sent: number; failed: number; processed: number };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notification-email-queue-summary"] }),
  });

  const markRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase.from("user_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user-notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Session expirée.");
      const { error } = await supabase.from("user_notifications")
        .update({ read_at: new Date().toISOString() })
        .is("read_at", null);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user-notifications"] }),
  });

  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  function openNotification(notification: UserNotification) {
    if (!notification.read_at) markRead.mutate(notification.id);
    if (role === "client") {
      void navigate({ to: "/app/$page", params: { page: "suivi-travaux" } });
    } else {
      void navigate({ to: "/app/interventions/$id", params: { id: notification.intervention_id } });
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9" aria-label={unreadCount ? `Notifications, ${unreadCount} non lues` : "Notifications"}>
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">{unreadCount > 9 ? "9+" : unreadCount}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-2rem))]">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={markAllRead.isPending} onClick={() => markAllRead.mutate()}>
              <CheckCheck className="mr-1 h-3.5 w-3.5" /> Tout lire
            </Button>
          )}
        </div>
        <DropdownMenuSeparator />
        <div className="flex items-center justify-between gap-3 px-3 py-2.5">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium"><Mail className="h-3.5 w-3.5" /> Alertes par e-mail</p>
            <p className="text-xs text-muted-foreground">Recevoir les mises à jour de vos interventions</p>
          </div>
          <Switch
            checked={emailPreferencesQuery.data?.emailEnabled ?? false}
            disabled={emailPreferencesQuery.isPending || emailPreferencesQuery.isError || emailPreferenceMutation.isPending}
            onCheckedChange={(checked) => emailPreferenceMutation.mutate(checked)}
            aria-label="Activer les notifications par e-mail"
          />
        </div>
        {emailPreferencesQuery.isError && <p role="alert" className="px-3 pb-2 text-xs text-destructive">Préférences e-mail indisponibles.</p>}
        {emailPreferenceMutation.isError && <p role="alert" className="px-3 pb-2 text-xs text-destructive">Impossible d’enregistrer votre préférence.</p>}
        {(role === "admin" || role === "secretaire") && (
          <div className="space-y-2 px-3 py-2">
            {emailQueueSummaryQuery.isPending && (
              <p className="text-xs text-muted-foreground">État de la file e-mail…</p>
            )}
            {emailQueueSummaryQuery.isError && (
              <p role="alert" className="text-xs text-destructive">État de la file e-mail indisponible.</p>
            )}
            {emailQueueSummaryQuery.data && (
              <div className="rounded-md bg-muted/50 px-2.5 py-2 text-xs text-muted-foreground" aria-live="polite">
                <p>
                  File e-mail : {emailQueueSummaryQuery.data.pending} en attente · {emailQueueSummaryQuery.data.processing} en cours · {emailQueueSummaryQuery.data.failed} en échec · {emailQueueSummaryQuery.data.sent} accepté(s) par le fournisseur.
                </p>
                {(emailQueueSummaryQuery.data.stale_processing > 0 || emailQueueSummaryQuery.data.exhausted > 0) && (
                  <p role="alert" className="mt-1 font-medium text-destructive">
                    Attention : {emailQueueSummaryQuery.data.stale_processing} traitement(s) bloqué(s) depuis plus de 15 min · {emailQueueSummaryQuery.data.exhausted} message(s) ayant atteint la limite de tentatives.
                  </p>
                )}
              </div>
            )}
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              disabled={sendEmailsMutation.isPending || emailQueueSummaryQuery.isPending || emailQueueSummaryQuery.isError || ((emailQueueSummaryQuery.data?.pending ?? 0) === 0 && (emailQueueSummaryQuery.data?.failed ?? 0) === 0)}
              onClick={() => sendEmailsMutation.mutate()}
            >
              <Mail className="mr-2 h-3.5 w-3.5" />
              {sendEmailsMutation.isPending ? "Traitement de la file…" : "Traiter les e-mails en attente"}
            </Button>
            {sendEmailsMutation.isSuccess && (
              <p className="text-xs text-muted-foreground">{sendEmailsMutation.data.sent} accepté(s) par le fournisseur, {sendEmailsMutation.data.failed} échec(s), {sendEmailsMutation.data.processed} traité(s). Cela ne confirme pas la livraison dans la boîte du destinataire.</p>
            )}
            {sendEmailsMutation.isError && (
              <p role="alert" className="text-xs text-destructive">{sendEmailsMutation.error.message}</p>
            )}
          </div>
        )}
        <DropdownMenuSeparator />
        {notificationsQuery.isPending && <p className="px-3 py-4 text-sm text-muted-foreground">Chargement des notifications…</p>}
        {notificationsQuery.isError && <p role="alert" className="px-3 py-4 text-sm text-destructive">Les notifications ne peuvent pas être chargées pour le moment.</p>}
        {!notificationsQuery.isPending && !notificationsQuery.isError && notifications.length === 0 && (
          <p className="px-3 py-5 text-center text-sm text-muted-foreground">Aucune notification pour le moment.</p>
        )}
        {notifications.map((notification) => (
          <DropdownMenuItem key={notification.id} onSelect={() => openNotification(notification)} className="cursor-pointer items-start gap-2 whitespace-normal py-3">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.read_at ? "bg-muted" : "bg-primary"}`} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{notification.title}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{notification.body}</span>
              <span className="mt-1 block text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(notification.created_at), { addSuffix: true, locale: fr })}</span>
            </span>
          </DropdownMenuItem>
        ))}
        {notifications.length > 0 && <><DropdownMenuSeparator /><p className="px-3 py-1 text-[11px] text-muted-foreground">Les notifications affichées sont personnelles et limitées à votre compte.</p></>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
