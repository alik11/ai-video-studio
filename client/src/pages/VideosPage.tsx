import { PageHeader, VideoGrid } from '../components/video';

export default function VideosPage({ favorite = false }: { favorite?: boolean }) {
  return (
    <div className="page">
      <PageHeader
        title={favorite ? 'Favorilerim' : 'Videolarım'}
        subtitle={favorite ? 'Yıldızladığın videolar.' : 'Üretim durumunu takip et, oynat, MP4 indir veya sil.'}
      />
      <VideoGrid favorite={favorite} />
    </div>
  );
}
