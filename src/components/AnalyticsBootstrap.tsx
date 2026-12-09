// Start the async pixel request when HTML arrives, even on a slow mobile connection.
export default function AnalyticsBootstrap() {
  return <script id="amt-analytics-bootstrap" dangerouslySetInnerHTML={{ __html: `
if (["www.agentmoneytracker.com","agentmoneytracker.com"].includes(location.hostname)) {
window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
 window.gtag('js',new Date());window.gtag('config','G-XKP9S9CNKJ');window.gtag('config','AW-17522906777');window.dispatchEvent(new Event('amt-analytics-ready'));
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;t.onload=function(){window.dispatchEvent(new Event('amt-meta-ready'))};s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','263977355782414');fbq('track','PageView');
}
` }} />;
}
