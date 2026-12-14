"use client";

import { getYouTubeEmbedUrl } from "@/lib/media";

interface SmartVideoPlayerProps {
  src: string;
  title?: string;
  className?: string;
}

export default function SmartVideoPlayer({
  src,
  title = "Kitchen Video",
  className = "w-full h-full",
}: SmartVideoPlayerProps) {
  const ytEmbedUrl = getYouTubeEmbedUrl(src);

  if (ytEmbedUrl) {
    return (
      <iframe
        key={ytEmbedUrl}
        src={ytEmbedUrl}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className={`${className} border-0 bg-black`}
      />
    );
  }

  return (
    <video
      key={src}
      src={src}
      controls
      playsInline
      className={`${className} object-cover bg-black`}
    />
  );
}
