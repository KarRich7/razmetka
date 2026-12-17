"""Give the existing templates stable CMS addresses without flattening their layout."""
from html.parser import HTMLParser
from html import escape, unescape
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
PAGES = {'home':'index.html','services':'services.html','projects':'projects.html','calculator':'calculator.html','contacts':'contacts.html','articles':'articles.html','service':'service.html'}
VOID = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
ATTRS = {'href','src','alt','title','placeholder','aria-label','min','max','step','required','maxlength','minlength','rows','accept','multiple','autocomplete'}
STYLE = {key:'' for key in ['color','backgroundColor','fontSize','fontWeight','lineHeight','textAlign','padding','margin','borderRadius','width','maxWidth','height','gap','gridTemplateColumns']}

class Annotator(HTMLParser):
    def __init__(self, page):
        super().__init__(convert_charrefs=False)
        self.page=page; self.out=[]; self.stack=[]; self.elements=[]; self.serial=0; self.inbody=False
    def new_id(self):
        self.serial+=1; return f'{self.page}-e{self.serial}'
    def handle_decl(self, decl): self.out.append('<!'+decl+'>')
    def handle_comment(self, data): self.out.append('<!--'+data+'-->')
    def handle_starttag(self, tag, attrs):
        if tag=='body': self.inbody=True
        attr=dict(attrs)
        skip=tag in {'script','style'} or any(n['skip'] for n in self.stack) or attr.get('id') in {'site-header','site-footer'}
        record=None
        if self.inbody and not skip and tag!='cms-copy':
            cms_id=attr.get('data-cms-id') or self.new_id()
            if attr.get('data-cms-id'): self.serial=max(self.serial,int(cms_id.rsplit('e',1)[-1]))
            if not attr.get('data-cms-id'): attrs.append(('data-cms-id',cms_id))
            values={k:(True if v is None else v) for k,v in attrs if k in ATTRS}
            record={'id':cms_id,'label':f'{tag} '+(attr.get('id') or attr.get('class') or ''),'tag':tag,'attrs':values,'originalAttrs':values.copy(),'visible':True,'order':None,'style':STYLE.copy()}
            self.elements.append(record)
        if tag=='cms-copy':
            cms_id=attr.get('data-cms-id') or self.new_id()
            self.serial=max(self.serial,int(cms_id.rsplit('e',1)[-1]))
            record={'id':cms_id,'label':'Текст','tag':tag,'attrs':{},'visible':True,'order':None,'style':STYLE.copy(),'text':'','original':''}
            self.elements.append(record)
        rendered=''.join(' '+k+(('="'+escape(str(v),quote=True)+'"') if v is not None else '') for k,v in attrs)
        self.out.append('<'+tag+rendered+'>')
        if tag not in VOID: self.stack.append({'tag':tag,'skip':skip,'record':record,'text':[]})
    def handle_startendtag(self,tag,attrs): self.handle_starttag(tag,attrs)
    def handle_endtag(self,tag):
        self.out.append('</'+tag+'>')
        if self.stack and self.stack[-1]['tag']==tag:
            node=self.stack.pop(); record=node['record']; text=''.join(node['text'])
            if record:
                if tag in {'option','textarea','cms-copy'}:
                    record['text']=text; record['original']=text
                if text.strip(): record['label']=f'{tag}: '+text.strip()[:110]
        if tag=='body':self.inbody=False
    def emit_text(self,data,rendered=None):
        decoded=unescape(data)
        for node in self.stack: node['text'].append(decoded)
        raw=rendered if rendered is not None else data
        parent=self.stack[-1]['tag'] if self.stack else ''
        skip=not self.inbody or not decoded.strip() or any(n['skip'] for n in self.stack) or parent in {'option','textarea','select','cms-copy','script','style'}
        if skip:self.out.append(raw);return
        cms_id=self.new_id()
        self.elements.append({'id':cms_id,'label':decoded.strip()[:110],'tag':'cms-copy','text':decoded,'original':decoded,'attrs':{},'visible':True,'order':None,'style':STYLE.copy()})
        self.out.append('<cms-copy data-cms-id="'+cms_id+'">'+raw+'</cms-copy>')
    def handle_data(self,data):self.emit_text(data)
    def handle_entityref(self,name):self.emit_text('&'+name+';')
    def handle_charref(self,name):self.emit_text('&#'+name+';')

def main():
    seed={'pages':{}}
    oldpath=PUBLIC/'cms-seed.json'
    old=json.loads(oldpath.read_text(encoding='utf-8')) if oldpath.exists() else {}
    for page,filename in PAGES.items():
        path=PUBLIC/filename
        parser=Annotator(page);parser.feed(path.read_text(encoding='utf-8-sig'));parser.close()
        path.write_text(''.join(parser.out),encoding='utf-8')
        title=filename
        import re
        raw=path.read_text(encoding='utf-8')
        found=re.search(r'<title>(.*?)</title>',raw,re.S)
        if found:title=unescape(found.group(1))
        found=re.search(r'<meta name="description" content="([^"]*)"',raw)
        seed['pages'][page]={'enabled':True,'title':title,'description':unescape(found.group(1)) if found else '', 'elements':parser.elements}
        print(page, len(parser.elements),'editable elements')
    old.update(seed)
    oldpath.write_text(json.dumps(old,ensure_ascii=False,indent=2),encoding='utf-8')

if __name__=='__main__':main()
