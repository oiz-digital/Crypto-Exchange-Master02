import { useGetAnnouncements } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

const TYPE_COLORS: Record<string, string> = {
  info: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  maintenance: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  news: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  promo: "bg-primary/10 text-primary border-primary/20",
};

export default function AnnouncementsPage() {
  const { data: announcements, isLoading } = useGetAnnouncements();

  const active = announcements?.filter((a) => a.isActive) ?? [];
  const inactive = announcements?.filter((a) => !a.isActive) ?? [];

  return (
    <AppLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-5">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-announcements-title">
            <Megaphone size={18} className="text-yellow-400" />
            Announcements
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {active.length} active announcements
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="border border-border rounded p-4 bg-card">
                <div className="flex items-center justify-between mb-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-3 w-full mb-1" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        ) : announcements && announcements.length > 0 ? (
          <div className="space-y-3">
            {active.length > 0 && (
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-2">Active</div>
                <div className="space-y-2">
                  {active.map((a) => (
                    <div
                      key={a.id}
                      className="border border-border rounded p-4 bg-card hover:bg-accent/20 transition-colors"
                      data-testid={`card-announcement-${a.id}`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="text-sm font-medium leading-snug">{a.title}</h3>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium", TYPE_COLORS[a.type] ?? TYPE_COLORS.info)}>
                            {a.type}
                          </span>
                          <Badge variant="secondary" className="text-[10px] h-4 px-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            active
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{a.content}</p>
                      <div className="text-[10px] text-muted-foreground/60 mt-2">
                        {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {inactive.length > 0 && (
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-2 mt-4">Past</div>
                <div className="space-y-2 opacity-60">
                  {inactive.map((a) => (
                    <div
                      key={a.id}
                      className="border border-border rounded p-4 bg-card"
                      data-testid={`card-announcement-inactive-${a.id}`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="text-sm font-medium leading-snug">{a.title}</h3>
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-medium flex-shrink-0", TYPE_COLORS[a.type] ?? TYPE_COLORS.info)}>
                          {a.type}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{a.content}</p>
                      <div className="text-[10px] text-muted-foreground/60 mt-2">
                        {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-16 text-center border border-border rounded bg-card" data-testid="text-empty-announcements">
            <Megaphone size={32} className="text-muted-foreground mx-auto mb-3 opacity-40" />
            <p className="text-sm text-muted-foreground">No announcements</p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
