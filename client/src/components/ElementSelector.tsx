import { PageHeader } from "@/components/PageHeader";
import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateSelector } from '../utils/selectorGenerator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader } from './ui/card';
import { ArrowRight, BookOpen, CircleAlert, Eye, Link2, Loader2, Newspaper, SquareMousePointer, Tag, X } from 'lucide-react';
import { savePendingMonitor } from '@/lib/pending-monitor';
import CreateMonitorForm from './CreateMonitorForm';
import type { MonitorConfig } from './CreateMonitorForm';
import '../App.css';

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface PinnedElement {
  selector: string;
  rect: HighlightRect;
  /** What the element says, so people can recognise what they picked. */
  text: string;
}

// Public pages that load quickly and have an obvious part to watch.
const examples = [
  {
    icon: Tag,
    title: 'The price of a book',
    site: 'books.toscrape.com',
    url: 'https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html',
    tile: 'bg-primary text-primary-foreground',
  },
  {
    icon: Newspaper,
    title: 'The top story on Hacker News',
    site: 'news.ycombinator.com',
    url: 'https://news.ycombinator.com/',
    tile: 'bg-changed text-changed-foreground',
  },
  {
    icon: BookOpen,
    title: "Wikipedia's article of the day",
    site: 'en.wikipedia.org',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    tile: 'bg-sky text-sky-foreground',
  },
];

/** Carries a message that is safe to show as is. */
class RenderError extends Error {}

type ElementSelectorProps = {
  /** Show only the picker, at a fixed height, for use inside another page. */
  embedded?: boolean;
  /** Called after a signed-out visitor's monitor is saved for later. */
  onNeedsAccount?: () => void;
};

export default function ElementSelector({ embedded = false, onNeedsAccount }: ElementSelectorProps) {
  const [url, setUrl] = useState('');
  const [loadedUrl, setLoadedUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('');
  const [hoverRect, setHoverRect] = useState<HighlightRect | null>(null);
  const [pinnedElement, setPinnedElement] = useState<PinnedElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proxyContent, setProxyContent] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMessage, setDialogMessage] = useState('');
  const [dialogType, setDialogType] = useState<'success' | 'error'>('success');
  const [formDialogOpen, setFormDialogOpen] = useState(false);

  const navigate = useNavigate();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hoveredElementRef = useRef<Element | null>(null);
  const pinnedSelectorRef = useRef<string | null>(null);

  // Keep ref in sync with state for event handlers
  useEffect(() => {
    pinnedSelectorRef.current = pinnedElement?.selector || null;
  }, [pinnedElement]);

  // Calculate element rect relative to iframe wrapper (for absolute positioning)
  const getElementRect = useCallback((element: Element): HighlightRect | null => {
    try {
      // getBoundingClientRect returns coordinates relative to the iframe's viewport
      // Since we are positioning absolutely inside the iframe wrapper (which matches the iframe viewport),
      // we can use these coordinates directly.
      const elementRect = element.getBoundingClientRect();

      return {
        top: elementRect.top,
        left: elementRect.left,
        width: elementRect.width,
        height: elementRect.height,
      };
    } catch {
      return null;
    }
  }, []);

  // Setup iframe event listeners
  const setupIframeListeners = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    try {
      const iframeDoc = iframe.contentDocument;
      if (!iframeDoc) {
        setError('Cannot access page content');
        return;
      }

      // Mouse move handler for hover
      const handleMouseMove = (e: MouseEvent) => {
        const target = e.target as Element;
        if (!target || target === hoveredElementRef.current) return;

        // Skip html and body
        const tagName = target.tagName.toLowerCase();
        if (tagName === 'html' || tagName === 'body') {
          setHoverRect(null);
          hoveredElementRef.current = null;
          return;
        }

        hoveredElementRef.current = target;
        const rect = getElementRect(target);
        setHoverRect(rect);
      };

      // Click handler for pinning
      const handleClick = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const target = e.target as Element;
        if (!target) return;

        // Skip html and body
        const tagName = target.tagName.toLowerCase();
        if (tagName === 'html' || tagName === 'body') return;

        const rect = getElementRect(target);
        if (!rect) return;

        const selector = generateSelector(target);

        // Toggle pin using ref for current state
        if (pinnedSelectorRef.current === selector) {
          setPinnedElement(null);
        } else {
          const text = (target.textContent || target.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
          setPinnedElement({ selector, rect, text: text.slice(0, 200) });
        }

        return false;
      };

      // Mouse leave handler
      const handleMouseLeave = () => {
        setHoverRect(null);
        hoveredElementRef.current = null;
      };

      // Attach event listeners
      iframeDoc.addEventListener('click', handleClick, true);
      iframeDoc.addEventListener('mousemove', handleMouseMove, true);
      iframeDoc.addEventListener('mouseleave', handleMouseLeave);
      iframeDoc.addEventListener('scroll', handleMouseLeave, true);
      iframeDoc.addEventListener('mousedown', (e) => e.preventDefault(), true);

      // Change cursor
      iframeDoc.body.style.cursor = 'crosshair';

      setError(null);
    } catch (err) {
      console.error('Error setting up iframe listeners:', err);
      setError('Cannot access page content');
    }
  }, [getElementRect]);

  // Fetch URL content via backend renderer
  const fetchRenderedHTML = useCallback(async (targetUrl: string): Promise<string> => {
    console.log(`Attempting to render via backend: ${targetUrl}`);
    setLoadingStatus('Opening the page…');

    try {
      const apiUrl = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002'}/api/render?url=${encodeURIComponent(targetUrl)}`;
      const response = await fetch(apiUrl, { credentials: 'include' });
      console.log(`Response from backend: ${response.status} ${response.statusText}`);

      if (response.status === 429) {
        throw new RenderError("You've opened a lot of pages. Sign in to keep going, or try again in 10 minutes.");
      }
      if (response.status === 503) {
        throw new RenderError('JustPing is busy right now. Try again in a few seconds.');
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const html = await response.text();
      console.log(`Received ${html.length} bytes from backend`);

      if (!html || html.length < 100) {
        throw new Error('Empty or invalid response');
      }

      // Rewrite relative URLs to absolute
      const baseUrl = new URL(targetUrl);
      const rewrittenHtml = rewriteUrls(html, baseUrl);

      return rewrittenHtml;
    } catch (err) {
      console.error('Backend render failed:', err);
      throw err;
    }
  }, []);

  // Rewrite relative URLs in HTML to absolute URLs
  const rewriteUrls = (html: string, baseUrl: URL): string => {
    // Rewrite src attributes
    let result = html.replace(
      /(<(?:img|script|iframe|video|audio|source|embed)[^>]*\s)src=["'](?!(?:https?:|data:|javascript:|#))([^"']+)["']/gi,
      (match, prefix, path) => {
        try {
          const absoluteUrl = new URL(path, baseUrl.origin).href;
          return `${prefix}src="${absoluteUrl}"`;
        } catch {
          return match;
        }
      }
    );

    // Rewrite href attributes for stylesheets
    result = result.replace(
      /(<link[^>]*\s)href=["'](?!(?:https?:|data:|#))([^"']+)["']/gi,
      (match, prefix, path) => {
        try {
          const absoluteUrl = new URL(path, baseUrl.origin).href;
          return `${prefix}href="${absoluteUrl}"`;
        } catch {
          return match;
        }
      }
    );

    // Rewrite CSS url() references
    result = result.replace(
      /url\(["']?(?!(?:https?:|data:))([^)"']+)["']?\)/gi,
      (match, path) => {
        try {
          const absoluteUrl = new URL(path, baseUrl.origin).href;
          return `url("${absoluteUrl}")`;
        } catch {
          return match;
        }
      }
    );

    // Add base tag if not present
    if (!/<base\s/i.test(result)) {
      result = result.replace(
        /<head([^>]*)>/i,
        `<head$1><base href="${baseUrl.origin}/">`
      );
    }

    return result;
  };

  // Load URL handler
  const openPage = useCallback(async (link: string) => {
    let normalizedUrl = link.trim();
    if (!normalizedUrl) return;

    if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
      normalizedUrl = 'https://' + normalizedUrl;
    }

    setIsLoading(true);
    setLoadingStatus('Opening the page…');
    setPinnedElement(null);
    setHoverRect(null);
    setError(null);
    setProxyContent(null);
    setLoadedUrl(normalizedUrl);

    try {
      const html = await fetchRenderedHTML(normalizedUrl);
      setProxyContent(html);
      setLoadingStatus('Almost there…');
    } catch (err) {
      console.error('Failed to fetch via backend renderer:', err);
      setError(err instanceof RenderError ? err.message : "JustPing couldn't open this page. Check the link and try again.");
      setIsLoading(false);
    }
  }, [fetchRenderedHTML]);

  const handleLoadUrl = () => openPage(url);

  const openExample = (link: string) => {
    setUrl(link);
    openPage(link);
  };

  // Write proxy content to iframe
  useEffect(() => {
    if (!proxyContent || !iframeRef.current) return;

    const iframe = iframeRef.current;

    const writeContent = () => {
      try {
        const doc = iframe.contentDocument;
        if (doc) {
          doc.open();
          // The preview shares our origin, so forbid any script the server-side
          // sanitiser missed. Written first so it applies to everything after it.
          doc.write(
            `<!doctype html><meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; form-action 'none'">${proxyContent}`
          );
          doc.close();
          setIsLoading(false);
          setLoadingStatus('');

          // Setup listeners after a brief delay to let content render
          setTimeout(() => {
            setupIframeListeners();
          }, 100);
        }
      } catch (err) {
        console.error('Error writing to iframe:', err);
        setError('Failed to render page content');
        setIsLoading(false);
      }
    };

    // Wait for iframe to be ready
    if (iframe.contentDocument?.readyState === 'complete') {
      writeContent();
    } else {
      iframe.addEventListener('load', writeContent, { once: true });
    }
  }, [proxyContent, setupIframeListeners]);



  // Handle Enter key in input
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleLoadUrl();
    }
  };

  // Handle iframe load (for non-proxy loads)
  const handleIframeLoad = useCallback(() => {
    if (!proxyContent) {
      // Direct iframe load - will likely hit CORS
      setIsLoading(false);
      setupIframeListeners();
    }
  }, [proxyContent, setupIframeListeners]);

  // Keep the outline on the picked element while the page scrolls, resizes or
  // is still loading styles and images.
  const pinnedSelector = pinnedElement?.selector;
  useEffect(() => {
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!pinnedSelector || !iframe || !doc?.body) return;

    const update = () => {
      const element = doc.querySelector(pinnedSelector);
      const rect = element && getElementRect(element);
      if (rect) setPinnedElement((prev) => prev && { ...prev, rect });
    };

    const observer = new ResizeObserver(update);
    observer.observe(iframe);
    observer.observe(doc.body);
    doc.addEventListener('scroll', update, true);
    doc.addEventListener('load', update, true);
    return () => {
      observer.disconnect();
      doc.removeEventListener('scroll', update, true);
      doc.removeEventListener('load', update, true);
    };
  }, [pinnedSelector, getElementRect]);

  // Handle pin button click - open configuration form
  const handlePinClick = useCallback(() => {
    if (!loadedUrl) return;
    setFormDialogOpen(true);
  }, [loadedUrl]);

  // Handle form submission - POST to create monitor
  const handleFormSubmit = useCallback(async (config: MonitorConfig) => {
    const targetType = pinnedElement 
      ? `Element - ${config.selector}` 
      : 'Full Page Monitor';

    const monitor = {
      websiteName: config.websiteName,
      targetType,
      url: config.url,
      selector: config.selector,
      frequency: config.frequency,
      duration: config.duration,
      alertsEnabled: config.alertsEnabled,
    };

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002'}/api/monitors/create`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(monitor),
      });

      if (response.status === 401) {
        setFormDialogOpen(false);
        if (onNeedsAccount) {
          savePendingMonitor(monitor);
          onNeedsAccount();
          return;
        }
        setDialogMessage('Sign in first, then create the monitor again.');
        setDialogType('error');
        setDialogOpen(true);
        return;
      }

      const data = await response.json();

      if (response.ok) {
        setFormDialogOpen(false);
        setDialogMessage(`JustPing is now watching "${config.websiteName}".`);
        setDialogType('success');
        setDialogOpen(true);
        
        setTimeout(() => {
          navigate('/navigate/monitors');
        }, 1500);
      } else if (response.status === 409) {
        setFormDialogOpen(false);
        setDialogMessage('You already have a monitor for this page. Taking you to your monitors.');
        setDialogType('error');
        setDialogOpen(true);
        
        setTimeout(() => {
          navigate('/navigate/monitors');
        }, 2000);
      } else {
        setFormDialogOpen(false);
        setDialogMessage(data.error || 'Something went wrong. Try again.');
        setDialogType('error');
        setDialogOpen(true);
      }
    } catch (err) {
      console.error('Error creating monitor:', err);
      setDialogMessage("Couldn't reach JustPing. Check your connection and try again.");
      setDialogType('error');
      setDialogOpen(true);
    }
  }, [pinnedElement, navigate, onNeedsAccount]);

  return (
    <div className={embedded ? 'flex h-[600px] max-h-[85dvh] min-h-[480px] flex-col' : 'app-page app-page--fill max-w-none'}>
      {!embedded && (
        <PageHeader
          title="New monitor"
          description="Open a page, then click the part you want to watch."
        />
      )}

      <div className="flex min-h-0 flex-1 flex-col">
      {/* Viewport Container */}
      <Card className={`min-h-0 flex-1 flex flex-col overflow-hidden ${embedded ? 'shadow-xl' : ''}`}>
        <CardHeader className="space-y-0 border-b bg-card p-3">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-0">
              <Link2 className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <Input
                type="text"
                className="h-11 bg-card pl-10 text-base text-card-foreground"
                aria-label="Page link"
                inputMode="url"
                autoCapitalize="none"
                placeholder="Paste a link to any page"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
              />
            </div>
            <Button onClick={handleLoadUrl} disabled={isLoading || !url.trim()} className="h-11 flex-1 px-5 text-base sm:flex-none">
              {isLoading ? <Loader2 className="animate-spin" /> : <ArrowRight />}
              Open page
            </Button>
          </div>
        </CardHeader>

        {proxyContent && !isLoading && !error && (
          <div className="flex min-h-[60px] flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-3 py-2.5" aria-live="polite">
            {pinnedElement ? (
              <>
                <div className="flex min-w-0 basis-full items-center gap-3 sm:flex-1 sm:basis-0">
                  <span className="shrink-0 border bg-primary px-2 py-0.5 text-sm font-bold text-primary-foreground">You picked</span>
                  <span className="truncate font-bold" title={pinnedElement.selector}>
                    {pinnedElement.text || 'This part of the page'}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Pick something else"
                    title="Pick something else"
                    className="ml-auto shrink-0 sm:ml-0"
                    onClick={() => setPinnedElement(null)}
                  >
                    <X />
                  </Button>
                </div>
                <Button onClick={handlePinClick} className="flex-1 sm:flex-none">
                  <Eye />
                  Watch this part
                </Button>
              </>
            ) : (
              <>
                <p className="flex min-w-0 flex-1 items-center gap-3 font-bold">
                  <SquareMousePointer className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Click the part you want to watch
                </p>
                <Button variant="outline" onClick={handlePinClick}>
                  Watch the whole page
                </Button>
              </>
            )}
          </div>
        )}

        <CardContent className="relative flex-1 overflow-hidden p-0">
          {!loadedUrl ? (
            <div className="absolute inset-0 overflow-y-auto">
              <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-center p-5 sm:p-8">
                <h3 className="text-xl font-extrabold sm:text-2xl">No link handy? Open one of these</h3>
                <ul className="mt-5 grid gap-4 md:grid-cols-3">
                  {examples.map(({ icon: Icon, title, site, url: link, tile }) => (
                    <li key={link}>
                      <button
                        type="button"
                        onClick={() => openExample(link)}
                        className="flex h-full w-full items-center gap-4 rounded-md border bg-card p-3 text-left shadow-md transition-[transform,box-shadow] duration-100 hover:translate-x-[var(--lift)] hover:translate-y-[var(--lift)] hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:flex-col md:items-start md:p-5"
                      >
                        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md border md:h-14 md:w-14 ${tile}`}>
                          <Icon className="h-6 w-6 md:h-7 md:w-7" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold leading-snug md:text-lg">{title}</span>
                          <span className="mt-1 block truncate font-mono text-xs text-muted-foreground">{site}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <>
              {error ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background z-50">
                  <div className="p-6 max-w-sm text-center">
                    <div className="w-12 h-12 rounded-md border bg-destructive text-destructive-foreground flex items-center justify-center mx-auto mb-4">
                      <CircleAlert className="h-6 w-6" />
                    </div>
                    <h3 className="mb-2 text-lg font-bold">This page didn't open</h3>
                    <p className="text-sm text-muted-foreground">{error}</p>
                    <Button variant="outline" size="sm" className="mt-4" onClick={handleLoadUrl}>
                      Try again
                    </Button>
                  </div>
                </div>
              ) : (
                <iframe
                  ref={iframeRef}
                  className="w-full h-full border-0 bg-white"
                  src="about:blank"
                  onLoad={handleIframeLoad}
                  sandbox="allow-same-origin allow-scripts allow-forms"
                  title="Page preview"
                />
              )}

              {isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 z-40">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                  <span className="text-sm font-medium">{loadingStatus}</span>
                </div>
              )}

              {/* Hover highlight */}
              {hoverRect && !pinnedElement && (
                <div
                  className="pointer-events-none border-[3px] border-dashed border-primary bg-primary/10 transition-all duration-75 z-20"
                  style={{
                    top: hoverRect.top,
                    left: hoverRect.left,
                    width: hoverRect.width,
                    height: hoverRect.height,
                    position: 'absolute',
                  }}
                />
              )}

              {/* Pinned highlight */}
              {pinnedElement && (
                <div
                  className="pointer-events-none border-[3px] border-primary bg-primary/20 z-30"
                  style={{
                    top: pinnedElement.rect.top,
                    left: pinnedElement.rect.left,
                    width: pinnedElement.rect.width,
                    height: pinnedElement.rect.height,
                    position: 'absolute',
                  }}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Monitor Configuration Form Dialog */}
      <Dialog open={formDialogOpen} onOpenChange={setFormDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <CreateMonitorForm
            selector={pinnedElement?.selector || ''}
            url={loadedUrl}
            websiteName={(() => {
              try {
                const iframeDoc = iframeRef.current?.contentDocument;
                return iframeDoc?.title || new URL(loadedUrl).hostname;
              } catch {
                return loadedUrl;
              }
            })()}
            onSubmit={handleFormSubmit}
            onCancel={() => setFormDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Success/Error Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className={dialogType === 'success' ? 'text-success' : 'text-destructive'}>
              {dialogType === 'success' ? 'Monitor created' : 'Monitor not created'}
            </DialogTitle>
            <DialogDescription className="whitespace-pre-line text-left">
              {dialogMessage}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
