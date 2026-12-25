export type ChangelogSection={title:string;items:string[]};
export type ChangelogRelease={version:string;date:string;sections:ChangelogSection[]};

/** Liest die CHANGELOG.md-Struktur (`## [Version] – Datum`, `### Abschnitt`, `- Punkt`) in ein strukturiertes Format. */
export function parseChangelog(markdown:string,limit=6):ChangelogRelease[]{
  const releases:ChangelogRelease[]=[];
  let current:ChangelogRelease|undefined,section:ChangelogSection|undefined;
  for(const line of markdown.replace(/\r\n?/g,"\n").split("\n")){
    const heading=/^##\s+\[([^\]]+)\]\s*[–—-]\s*(.+?)\s*$/.exec(line);
    if(heading){
      current={version:heading[1].trim(),date:heading[2].trim(),sections:[]};
      releases.push(current);section=undefined;continue;
    }
    if(!current)continue;
    const sub=/^###\s+(.+?)\s*$/.exec(line);
    if(sub){section={title:sub[1].trim(),items:[]};current.sections.push(section);continue;}
    if(!section)continue;
    const item=/^\s*[-*]\s+(.+?)\s*$/.exec(line);
    if(item)section.items.push(item[1]);
  }
  return releases.filter(release=>release.sections.some(section=>section.items.length>0)).slice(0,limit);
}
