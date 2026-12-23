import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  RotateCcw,
  SwitchCamera,
  X,
  AlertCircle,
  Upload,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useTx } from '../i18n';

export interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  title?: string;
  preferredFacingMode?: 'environment' | 'user';
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  title = 'カメラで撮影',
  preferredFacingMode = 'environment',
}) => {
  const tx = useTx();
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(preferredFacingMode);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [hasCameraSupport, setHasCameraSupport] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Helper to cleanly stop all media tracks
  const stopCurrentStream = () => {
    const activeStream = streamRef.current;
    if (activeStream) {
      activeStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStream(null);
  };

  // Start WebRTC camera stream
  const startCamera = async (mode: 'environment' | 'user') => {
    stopCurrentStream();
    setErrorMessage(null);
    setIsInitializing(true);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setHasCameraSupport(false);
      setErrorMessage('お使いのブラウザまたは環境（非HTTPS/制限付きiframe）ではカメラAPIがサポートされていません。下のボタンから端末カメラまたはファイル選択をご利用ください。');
      setIsInitializing(false);
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      };

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = newStream;
      setStream(newStream);
      setHasCameraSupport(true);

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        await videoRef.current.play().catch(() => {
          // Autoplay might be handled by user action
        });
      }
    } catch (err: unknown) {
      const error = err as { name?: string; message?: string };
      setHasCameraSupport(false);

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setErrorMessage(
          'カメラはまだ許可されていません。もう一度試すときは、英語の画面で「Allow Camera access（カメラを許可する）」を押してください。「Disallow」は「許可しない」です。写真ファイルから選ぶこともできます。'
        );
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        setErrorMessage('カメラが見つかりません。カメラが接続されているか確認するか、画像ファイル選択をご利用ください。');
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        setErrorMessage('カメラが他のアプリまたはブラウザタブで使用されています。他のアプリを閉じて再試行してください。');
      } else if (error.name === 'SecurityError') {
        setErrorMessage('iframeまたはセキュリティ設定によりカメラへのアクセスが制限されています。下のボタンから端末カメラ／ファイル選択をご利用ください。');
      } else {
        setErrorMessage('カメラの起動に失敗しました。下のボタンから端末のカメラまたはファイル選択をご利用ください。');
      }
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCapturedBlob(null);
      setCapturedDataUrl(null);
      setErrorMessage(null);
      // 許可済みならすぐ起動。まだなら、英語の許可画面の前に日本語で案内する。
      void (async () => {
        try {
          const status = await navigator.permissions?.query({ name: 'camera' as PermissionName });
          if (status?.state === 'granted') {
            setShowGuide(false);
            void startCamera(facingMode);
            return;
          }
        } catch {
          // 判定できない環境では案内を出す
        }
        setShowGuide(true);
      })();
    } else {
      stopCurrentStream();
      setCapturedBlob(null);
      setCapturedDataUrl(null);
      setErrorMessage(null);
      setShowGuide(false);
    }
    return () => {
      stopCurrentStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleToggleFacingMode = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    void startCamera(nextMode);
  };

  // Shutter click: snapshot current video frame to canvas
  const handleShutter = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedBlob(blob);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setCapturedDataUrl(dataUrl);
        // Stop stream while reviewing captured photo
        stopCurrentStream();
      },
      'image/jpeg',
      0.88
    );
  };

  const handleRetake = () => {
    setCapturedBlob(null);
    setCapturedDataUrl(null);
    void startCamera(facingMode);
  };

  const handleUsePhoto = () => {
    if (!capturedBlob) return;
    const file = new File([capturedBlob], `camera_${Date.now()}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
    stopCurrentStream();
    onCapture(file);
    onClose();
  };

  const handleFallbackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      stopCurrentStream();
      onCapture(file);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tx(title)}
    >
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl overflow-hidden flex flex-col shadow-2xl max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950 text-white shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold">{tx(title)}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCurrentStream();
              onClose();
            }}
            aria-label={tx('閉じる')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:border-emerald-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewfinder / Preview Body */}
        <div className="relative bg-black flex-1 min-h-[300px] max-h-[60vh] flex items-center justify-center overflow-hidden">
          {showGuide ? (
            <div className="p-5 text-center text-slate-200 max-w-sm space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
                <Camera className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-white">{tx('カメラを使いますか？')}</h4>
              <p className="text-sm text-slate-200 leading-relaxed">
                {tx('次に、英語の画面が出ます。')}
                <br />
                <strong className="text-white">「Allow Camera access」</strong>{tx('を押すと、カメラを使えます（許可）。')}
                <br />
                <strong className="text-white">「Disallow」</strong>{tx('は「許可しない」です。押すとカメラは使えません。')}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">{tx('カメラを使いたくないときは、下の「写真ファイルから選ぶ」でも大丈夫です。')}</p>
              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => { setShowGuide(false); void startCamera(facingMode); }}
                  className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:border-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Camera className="w-4 h-4" />
                  {tx('カメラを使う')}
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-700 bg-slate-800 hover:border-emerald-500 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {tx('写真ファイルから選ぶ')}
                </button>
              </div>
            </div>
          ) : capturedDataUrl ? (
            // Captured Snapshot Preview
            <div className="relative w-full h-full flex items-center justify-center">
              <img
                src={capturedDataUrl}
                alt={tx('撮影したプレビュー写真')}
                className="max-w-full max-h-[60vh] object-contain"
              />
              <div className="absolute top-2 left-2 px-2.5 py-1 rounded-md bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{tx('撮影完了（内容を確認してください）')}</span>
              </div>
            </div>
          ) : errorMessage ? (
            // Error & Fallback Guide
            <div className="p-5 text-center text-slate-200 max-w-sm space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-white">{tx('カメラ起動の案内')}</h4>
              <p className="text-xs text-slate-300 leading-relaxed">{tx(errorMessage)}</p>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fallbackInputRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:border-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Camera className="w-4 h-4" />
                  {tx('端末のカメラ／写真から選択')}
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-800 hover:border-emerald-500 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {tx('カメラを再試行する')}
                </button>
              </div>
            </div>
          ) : (
            // Live Viewfinder
            <div className="relative w-full h-full flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover max-h-[60vh]"
              />
              {/* Overlay framing lines */}
              <div className="pointer-events-none absolute inset-6 border border-white/30 rounded-xl flex items-center justify-center">
                <div className="text-[11px] text-white/70 bg-black/50 px-2 py-0.5 rounded backdrop-blur-xs">
                  {tx('書類が枠内に収まるよう撮影してください')}
                </div>
              </div>
              {/* Switch camera button */}
              <button
                type="button"
                onClick={handleToggleFacingMode}
                className="absolute top-3 right-3 min-h-[36px] px-2.5 rounded-lg bg-black/60 hover:border-emerald-500 border border-white/20 text-white text-xs font-medium flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
                aria-label={tx('前面・背面カメラ切替')}
              >
                <SwitchCamera className="w-4 h-4" />
                <span>{tx(facingMode === 'environment' ? '背面' : '前面')}</span>
              </button>
            </div>
          )}

          {isInitializing && !showGuide && !capturedDataUrl && !errorMessage && (
            <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-white text-xs font-semibold">
              {tx('カメラを起動しています...')}
            </div>
          )}
        </div>

        {/* Action Bar Footer */}
        <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          {capturedDataUrl ? (
            // Snapshot review buttons
            <div className="w-full flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRetake}
                className="min-h-[44px] flex-1 px-3 rounded-xl border border-slate-700 bg-slate-800 hover:border-emerald-500 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {tx('撮り直す')}
              </button>
              <button
                type="button"
                onClick={handleUsePhoto}
                className="min-h-[44px] flex-1 px-3 rounded-xl bg-emerald-600 hover:border-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                {tx('この写真を使う')}
              </button>
            </div>
          ) : (
            // Live Shutter & Alternate input button
            <div className="w-full flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[44px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:border-emerald-500 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title={tx('端末の画像ファイルから選択')}
              >
                <Upload className="w-4 h-4" />
                <span>{tx('ファイル選択')}</span>
              </button>

              {showGuide ? (
                <span className="flex-1 text-center text-xs text-slate-400">{tx('上の案内を読んで、ボタンを押してください')}</span>
              ) : hasCameraSupport && !errorMessage ? (
                <button
                  type="button"
                  onClick={handleShutter}
                  disabled={isInitializing}
                  aria-label={tx('シャッターを切る')}
                  className="w-14 h-14 rounded-full bg-white hover:border-emerald-500 border-4 border-slate-400 active:scale-95 transition-transform flex items-center justify-center cursor-pointer shadow-lg disabled:opacity-50"
                >
                  <div className="w-10 h-10 rounded-full bg-emerald-600 border-2 border-white" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => fallbackInputRef.current?.click()}
                  className="min-h-[44px] flex-1 px-4 rounded-xl bg-emerald-600 hover:border-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  {tx('端末カメラで撮影')}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopCurrentStream();
                  onClose();
                }}
                className="min-h-[44px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:border-emerald-500 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {tx('キャンセル')}
              </button>
            </div>
          )}
        </div>

        {/* Hidden fallback file input (capture="environment" for direct device camera) */}
        <input
          ref={fallbackInputRef}
          type="file"
          accept="image/*"
          capture={preferredFacingMode}
          className="hidden"
          onChange={(e) => {
            handleFallbackFileChange(e);
            e.target.value = '';
          }}
        />
        {/* Hidden standard file picker input (without capture) */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          className="hidden"
          onChange={(e) => {
            handleFallbackFileChange(e);
            e.target.value = '';
          }}
        />
        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
};
