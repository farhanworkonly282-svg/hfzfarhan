import {useEffect, useState} from 'react';
import {ExternalLink, Play, X} from 'lucide-react';
import {
  SITE_INFO,
  extractYouTubeId,
  safeExternalUrl,
  type VideoCategory,
  type VideoSlot,
} from '../data/siteContent';

interface VideoSlotModalProps {
  slot: VideoSlot | null;
  initialMode: 'play' | 'edit';
  onSave: (updated: VideoSlot) => void;
  onClose: () => void;
}

const SLOT_CATEGORIES: Exclude<VideoCategory, 'All'>[] = [
  "Qur'anic Excerpts",
  'Hadith Excerpts',
  'Islamic Reminders',
  'YouTube Shorts',
];

export function VideoSlotModal({
  slot,
  initialMode,
  onSave,
  onClose,
}: VideoSlotModalProps) {
  const [mode, setMode] = useState<'play' | 'edit'>(initialMode);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Exclude<VideoCategory, 'All'>>("Qur'anic Excerpts");
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [customThumbnail, setCustomThumbnail] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slot) return;
    setMode(initialMode);
    setTitle(slot.title);
    setCategory(slot.category);
    setYoutubeUrl(slot.youtubeUrl);
    setCustomThumbnail(slot.customThumbnail || '');
    setDescription(slot.description);
    setError('');
  }, [slot, initialMode]);

  useEffect(() => {
    if (!slot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slot, onClose]);

  if (!slot) return null;

  const videoId = extractYouTubeId(youtubeUrl);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(youtubeUrl);
    if (!title.trim()) {
      setError('Please enter the exact video title.');
      return;
    }
    if (!id) {
      setError('Please paste a valid YouTube video or Shorts URL.');
      return;
    }
    setError('');
    onSave({
      ...slot,
      title: title.trim(),
      category,
      youtubeUrl: youtubeUrl.trim(),
      customThumbnail: customThumbnail.trim(),
      description: description.trim() || `${category} video from @depthsofislam.`,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl luxury-surface rounded-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-accent/20">
          <div className="flex items-center gap-3 text-xs text-accent font-medium">
            <span>{category}</span>
            {videoId && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setMode(mode === 'play' ? 'edit' : 'play')}
                  className="text-[#F5F2EA] hover:text-accent underline underline-offset-4 cursor-pointer"
                >
                  {mode === 'play' ? 'Edit Video Details' : 'Switch to Player'}
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close video dialog"
            className="inline-flex items-center justify-center w-9 h-9 text-[#F5F2EA] hover:text-accent rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'play' && videoId ? (
          <div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
                title={title || 'YouTube video player'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3
                  id="video-modal-title"
                  className="font-display text-2xl font-semibold text-[#F5F2EA]"
                >
                  {title}
                </h3>
                <p className="mt-1 text-sm text-[#B5AFA2]">{description}</p>
              </div>
              <a
                href={safeExternalUrl(youtubeUrl) || SITE_INFO.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg gold-button whitespace-nowrap shrink-0 self-start"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Watch on YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-6 sm:p-8 space-y-5">
            <div>
              <h3
                id="video-modal-title"
                className="font-display text-2xl font-semibold text-[#F5F2EA]"
              >
                Update Video Slot
              </h3>
              <p className="mt-1 text-sm text-[#B5AFA2]">
                Paste a real YouTube or Shorts URL from <span className="text-accent">@depthsofislam</span>. The thumbnail is fetched automatically unless you provide a custom thumbnail URL.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="video-title" className="block text-xs font-medium text-[#D5CFC2] mb-1.5">
                  Video Title
                </label>
                <input
                  id="video-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter your YouTube video title"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div>
                <label htmlFor="video-category" className="block text-xs font-medium text-[#D5CFC2] mb-1.5">
                  Category
                </label>
                <select
                  id="video-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Exclude<VideoCategory, 'All'>)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[#F5F2EA] focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {SLOT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="video-url" className="block text-xs font-medium text-[#D5CFC2] mb-1.5">
                YouTube Video or Shorts URL
              </label>
              <input
                id="video-url"
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtube.com/shorts/..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label htmlFor="video-thumb" className="block text-xs font-medium text-[#D5CFC2] mb-1.5">
                Custom Thumbnail URL (optional)
              </label>
              <input
                id="video-thumb"
                type="url"
                value={customThumbnail}
                onChange={(e) => setCustomThumbnail(e.target.value)}
                placeholder="Leave blank to use official YouTube thumbnail"
                className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[#F5F2EA] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label htmlFor="video-desc" className="block text-xs font-medium text-[#D5CFC2] mb-1.5">
                Short Description
              </label>
              <textarea
                id="video-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[#F5F2EA] focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-red-400">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#D5CFC2] bg-[#121212] border border-white/15 rounded-lg hover:border-white/30 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
              >
                Save Video Slot
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
