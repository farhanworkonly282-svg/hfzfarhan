<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet
  version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
>
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>XML Sitemap | Hafiz Muhamed Farhan</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 40px 20px;
            background: #050505;
            color: #F5F2EA;
            font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            line-height: 1.6;
          }
          .container {
            max-width: 880px;
            margin: 0 auto;
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 16px;
            padding: 32px;
          }
          .badge {
            display: inline-block;
            font-size: 12px;
            letter-spacing: 0.06em;
            text-transform: uppercase;
            color: #D4AF37;
            margin-bottom: 8px;
          }
          h1 {
            margin: 0 0 8px;
            font-size: 28px;
            font-weight: 700;
          }
          p {
            margin: 0 0 24px;
            color: #B5AFA2;
            font-size: 14px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 14px;
          }
          th {
            text-align: left;
            padding: 12px 14px;
            color: #D4AF37;
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          }
          td {
            padding: 14px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          }
          a {
            color: #F5E6B3;
            text-decoration: none;
          }
          a:hover {
            text-decoration: underline;
          }
          .mono {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 13px;
            color: #D5CFC2;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="badge">Search Engine Index</div>
          <h1>XML Sitemap</h1>
          <p>
            Standard XML Sitemap for Hafiz Muhamed Farhan (hfzfarhangdr.vercel.app). Search crawlers read the underlying XML structure directly.
          </p>
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <th>Priority</th>
                <th>Change Frequency</th>
                <th>Last Updated</th>
              </tr>
            </thead>
            <tbody>
              <xsl:for-each select="sitemap:urlset/sitemap:url">
                <tr>
                  <td>
                    <a href="{sitemap:loc}">
                      <xsl:value-of select="sitemap:loc" />
                    </a>
                  </td>
                  <td class="mono"><xsl:value-of select="sitemap:priority" /></td>
                  <td><xsl:value-of select="sitemap:changefreq" /></td>
                  <td class="mono"><xsl:value-of select="sitemap:lastmod" /></td>
                </tr>
              </xsl:for-each>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
