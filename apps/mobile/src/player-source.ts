// YouTube embeds opened in a native WebView must identify the installed client.
// Use the actual OS application ID (Expo Go's bundle ID in the preview host),
// not a made-up web origin or a different app's identifier.
export function youtubePlayerSource(id:string,installedAppId:string|null) {
  if(!/^[A-Za-z0-9_-]{11}$/.test(id)||!installedAppId)return null;
  const appId=installedAppId.toLowerCase();
  if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(appId))return null;
  return {uri:'https://www.youtube-nocookie.com/embed/'+id+'?playsinline=1&rel=0',
    headers:{Referer:'https://'+appId+'/'}};
}
