// Adapter for the fixed statements in room-worker.js. Only server-owned
// SQL templates go through this module. Player data stays in bound parameters.
const cache = new Map()
export function toPostgres(template) {
  if (cache.has(template)) return cache.get(template)
  let n = 0
  let sql = template.trim().replace(/\?/g, () => '$' + (++n))
    .replace(/\b(FROM|INTO|UPDATE|JOIN) (vesper_\w+)/gi, '$1 afterglow.$2')
    .replace(/h_sdp IS (\$\d+)/g, 'h_sdp IS NOT DISTINCT FROM $1')
    .replace(/ IS NOT (\$\d+)/g, ' IS DISTINCT FROM $1')
    .replace(/AS auditedSeq/g, 'AS "auditedSeq"')
    .replace(/substr\(code,-2\)/g, 'right(code,2)')
    .replace(/json_group_array\(json_array\(([^]*?)\)\)\s+FROM/g,
      "coalesce(json_agg(json_build_array($1))::text,'[]') FROM")
    .replace(/json_set\(settings,'\$\.(\w+)',json\((\$\d+)\)\)/g,
      "jsonb_set(settings::jsonb,'{$1}',$2::text::jsonb)::text")
    .replace(/json_set\((\$\d+),'\$\.pulse',json_extract\(settings,'\$\.pulse'\)\)/g,
      "jsonb_set($1::text::jsonb,'{pulse}',coalesce(settings::jsonb->'pulse','null'::jsonb))::text")
    .replace(/json_extract\(([\w.]+),'\$([^']+)'\)/g, (_, column, field) => {
      const path = field.match(/\w+/g).join(',')
      const text = '('+column+"::jsonb #>> '{"+path+"}')"
      if (/^(kind|route|[hg]Pulse)$/.test(path)) return text
      if (/^(foot|pin|world|pulse|best|lock|links)(,|$)/.test(path) && (!path.includes(',') || path.startsWith('links,')))
        return '('+column+"::jsonb #> '{"+path+"}')"
      return text+'::bigint'
    })
  if (template.startsWith('WITH RECURSIVE space')) {
    // A concurrent claimant can only take a stale seat. No REPLACE on a live row.
    sql = sql.replace('INSERT OR REPLACE','INSERT')
      .replace(/printf\('%02d',n\)/g,"lpad(n::text,2,'0')")
      .replace('json_object(', 'json_build_object(')
      .replace(')),$2,$3', '))::text,$2,$3')
      .replace('LIMIT 1 RETURNING','LIMIT 1 ON CONFLICT(code) DO UPDATE SET expires=excluded.expires,settings=excluded.settings,h_key=excluded.h_key,h_seen=excluded.h_seen,g_key=NULL,g_seen=NULL,h_frame=NULL,g_frame=NULL,h_sdp=NULL,g_sdp=NULL WHERE vesper_rooms.h_seen<=$8 RETURNING')
  }
  cache.set(template, sql)
  return sql
}
export function database(sql) {
  function statement(text) {
    const query = toPostgres(text)
    return {bind(...params) {
      const run = (conn=sql) => conn.unsafe(query,params)
      return {run, async first() {
        const [row] = await run()
        if (row) for (const k of ['expires','seen','h_seen','revision','updated','auditedSeq','transit'])
          if (row[k]!=null) row[k]=Number(row[k])
        return row
      }}
    }}
  }
  return {prepare:statement, batch:items=>sql.begin(tx=>items.map(item=>item.run(tx)))}
}
