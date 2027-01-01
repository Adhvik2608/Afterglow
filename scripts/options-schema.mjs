import {writeFileSync} from 'node:fs'
import {defaults,settingsList,sections,validKey} from '../settings-schema.js'
const properties={}
for(const [key,value] of Object.entries(defaults)){
 const opt=settingsList.find(r=>r[0]===key)
 properties[key]={title:opt?.[1]??key,type:typeof value,default:value,enum:opt?.[2],description:opt?.[4]||undefined}
}
properties.bindings.additionalProperties={type:'string',pattern:validKey.toString().split('/')[1]}
properties.bindings.propertyNames={pattern:properties.bindings.additionalProperties.pattern}
const schema={$schema:'https://json-schema.org/draft/2020-12/schema',title:'Afterglow settings',type:'object',properties,additionalProperties:true,'x-categories':Object.fromEntries(sections)}
writeFileSync(new URL('../settings.schema.json',import.meta.url),JSON.stringify(schema,null,2)+'\n')
