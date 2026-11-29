import { Badge } from '@/components/ui/badge';
import type { BlogPost } from '@/content/home';
import { cn } from '@/lib/utils';

interface BlogCardProps {
  post: BlogPost;
  className?: string;
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Post do "Diário da Cunhagem". Editorial fora do escopo: sem link, selo "Em breve". */
export function BlogCard({ post, className }: BlogCardProps) {
  return (
    <article className={cn('grid content-start gap-3', className)}>
      <img
        src={post.image.src}
        alt={post.image.alt}
        width={post.image.width}
        height={post.image.height}
        loading="lazy"
        className="aspect-[16/10] w-full rounded-lg object-cover"
      />
      <p className="text-caption text-muted-foreground">
        <time dateTime={post.date}>{dateFormat.format(new Date(post.date))}</time> ·{' '}
        {post.readingMinutes} min de leitura
      </p>
      <h3 className="text-body-lg font-bold">{post.title}</h3>
      <p className="text-body text-muted-foreground">{post.excerpt}</p>
      <p className="flex items-center gap-2 text-caption text-muted-foreground">
        Ler mais <Badge variant="outline">Em breve</Badge>
      </p>
    </article>
  );
}
