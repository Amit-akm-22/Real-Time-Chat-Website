import { useEffect, useState } from 'react';
import {
  Download,
  File,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Loader2,
  Maximize2,
  X,
} from 'lucide-react';
import { chatService, formatFileSize } from '../../services/chat.service.js';

const imageBlobUrlCache = new Map();

const pickFileIcon = (mimeType = '', filename = '') => {
  const lower = `${mimeType} ${filename}`.toLowerCase();
  if (lower.includes('zip') || lower.includes('compressed')) return FileArchive;
  if (lower.includes('csv') || lower.includes('sheet') || lower.includes('excel')) {
    return FileSpreadsheet;
  }
  if (
    lower.includes('pdf') ||
    lower.includes('text') ||
    lower.includes('word') ||
    lower.includes('document') ||
    lower.includes('json')
  ) {
    return FileText;
  }
  return File;
};

const ImageAttachmentItem = ({ attachment, isOwn }) => {
  const fileId = String(attachment.fileId || '');
  const [srcUrl, setSrcUrl] = useState(
    () => attachment.localPreviewUrl || imageBlobUrlCache.get(fileId) || ''
  );
  const [isLoading, setIsLoading] = useState(!srcUrl && Boolean(fileId));
  const [loadFailed, setLoadFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (attachment.localPreviewUrl) {
      setSrcUrl(attachment.localPreviewUrl);
      setIsLoading(false);
      return undefined;
    }
    if (!fileId) return undefined;

    if (imageBlobUrlCache.has(fileId)) {
      setSrcUrl(imageBlobUrlCache.get(fileId));
      setIsLoading(false);
      return undefined;
    }

    let cancelled = false;
    setIsLoading(true);
    setLoadFailed(false);

    chatService
      .fetchFileBlob(fileId)
      .then((blob) => {
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        imageBlobUrlCache.set(fileId, url);
        setSrcUrl(url);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fileId, attachment.localPreviewUrl]);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const handleDownload = async (e) => {
    e?.stopPropagation();
    if (!fileId) return;
    try {
      const blob = await chatService.fetchFileBlob(fileId, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.filename || 'image';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Fallback: if cached blob exists, download it
      if (srcUrl) {
        const link = document.createElement('a');
        link.href = srcUrl;
        link.download = attachment.filename || 'image';
        link.click();
      }
    }
  };

  return (
    <>
      <div className="msg-image-card">
        {isLoading ? (
          <div className="skeleton msg-image-skeleton" />
        ) : loadFailed || !srcUrl ? (
          <div className={`msg-file-card ${isOwn ? 'own' : 'other'}`}>
            <File size={18} />
            <span className="msg-file-name">{attachment.filename}</span>
          </div>
        ) : (
          <div className="msg-image-wrap" onClick={() => setLightboxOpen(true)}>
            <img src={srcUrl} alt={attachment.filename || 'Attachment'} className="msg-image-el" />
            <span className="msg-image-zoom-hint" aria-hidden="true">
              <Maximize2 size={14} />
            </span>
          </div>
        )}
      </div>

      {lightboxOpen && srcUrl && (
        <div
          className="image-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={attachment.filename}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="image-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span className="image-lightbox-name">{attachment.filename}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDownload}
              >
                <Download size={15} />
                Download
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close preview"
                style={{ color: '#ffffff', background: 'rgba(255,255,255,0.12)' }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <img
            src={srcUrl}
            alt={attachment.filename}
            className="image-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};

const FileAttachmentItem = ({ attachment, isOwn }) => {
  const [downloading, setDownloading] = useState(false);
  const IconComponent = pickFileIcon(attachment.mimeType, attachment.filename);
  const fileId = String(attachment.fileId || '');

  const handleDownload = async () => {
    if (!fileId || downloading) return;
    setDownloading(true);
    try {
      const blob = await chatService.fetchFileBlob(fileId, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.filename || 'file';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className={`msg-file-card ${isOwn ? 'own' : 'other'}`}>
      <div className={`msg-file-icon ${isOwn ? 'own' : 'other'}`}>
        <IconComponent size={18} />
      </div>
      <div className="msg-file-meta">
        <div className="msg-file-name" title={attachment.filename}>
          {attachment.filename}
        </div>
        <div className="msg-file-size">{formatFileSize(attachment.size)}</div>
      </div>
      {fileId && (
        <button
          type="button"
          className={`msg-file-download-btn ${isOwn ? 'own' : 'other'}`}
          onClick={handleDownload}
          disabled={downloading}
          aria-label={`Download ${attachment.filename}`}
          title="Download file"
        >
          {downloading ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
        </button>
      )}
    </div>
  );
};

export const AttachmentPreviewList = ({ attachments = [], isOwn = false }) => {
  if (!Array.isArray(attachments) || attachments.length === 0) return null;

  return (
    <div className="msg-attachments-list">
      {attachments.map((att, index) =>
        att.kind === 'image' ? (
          <ImageAttachmentItem
            key={att.fileId || `${att.filename}-${index}`}
            attachment={att}
            isOwn={isOwn}
          />
        ) : (
          <FileAttachmentItem
            key={att.fileId || `${att.filename}-${index}`}
            attachment={att}
            isOwn={isOwn}
          />
        )
      )}
    </div>
  );
};
