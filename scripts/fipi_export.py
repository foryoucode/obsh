"""Read-only exporter for the public FIPI bank; no solving or answer guessing.

Official conditions are kept separately from any answer key. HTTP protocol field
names were inspected in a public client implementation; this parser is original.
"""
from __future__ import annotations
import argparse, base64, hashlib, http.cookiejar, json, mimetypes, re, sys, time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.request import HTTPCookieProcessor, Request, build_opener
from lxml import html, etree

HOST='https://ege.fipi.ru'
PROJECT='756DF168F63F9A6341711C61AA5EC578'
NS={'html':'http://www.w3.org/1999/xhtml'}
ALLOWED_TAGS={'div','p','span','br','table','thead','tbody','tfoot','tr','td','th','ul','ol','li','b','strong','i','em','u','sub','sup','img','hr','h1','h2','h3','h4','blockquote','math','mrow','mi','mn','mo','mfrac','msup','msub','msubsup','mtext','msqrt','mfenced','mover','munder','munderover','mtable','mtr','mtd'}
DROP_TAGS={'script','style','iframe','object','embed','form','input','button','select','textarea','link','meta','base','audio','video','source'}

class ExportError(RuntimeError):pass

def text(node):
    return re.sub(r'[ \t\xa0]+',' ',' '.join(node.itertext())).strip()

def clean_html(node):
    copied=html.fromstring(etree.tostring(node,encoding='unicode'))
    for el in list(copied.iter()):
        if not isinstance(el.tag,str):continue
        tag=el.tag.split('}')[-1].split(':')[-1].lower();el.tag=tag
        if tag in DROP_TAGS:
            if el is copied:return ''
            el.drop_tree();continue
        if tag not in ALLOWED_TAGS:
            if el is not copied:el.drop_tag()
            continue
        attrs={}
        for name,value in el.attrib.items():
            if name in {'colspan','rowspan'} and re.fullmatch(r'\d{1,2}',value):attrs[name]=value
            if name=='src' and tag=='img':
                url=urljoin(HOST+'/',value)
                if urlsplit(url).hostname=='ege.fipi.ru' and urlsplit(url).scheme=='https':attrs['src']=url
            if name=='alt' and tag=='img':attrs['alt']=value[:300]
        el.attrib.clear();el.attrib.update(attrs)
    return etree.tostring(copied,encoding='unicode',method='html')

def parse_page(raw: bytes|str,source_url:str):
    if isinstance(raw,bytes):
        # FIPI's legacy bank declares Windows-1251; UTF-8 exports are also accepted.
        if re.search(br'charset\s*=\s*["\']?\s*(?:windows-1251|cp1251)',raw[:6000],re.I):decoded=raw.decode('cp1251',errors='replace')
        else:
            try:decoded=raw.decode('utf-8')
            except UnicodeDecodeError:decoded=raw.decode('cp1251',errors='replace')
    else:decoded=raw
    if not decoded.strip():raise ExportError('Пустая страница банка.')
    doc=html.fromstring(decoded)
    count=re.search(r'setQCount\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)',decoded)
    total,page,size=(map(int,count.groups()) if count else (None,None,None))
    tasks=[];warnings=[]
    blocks=doc.xpath('//div[contains(concat(" ",normalize-space(@class)," ")," qblock ") and starts-with(@id,"q")]')
    for block in blocks:
        qid=block.attrib['id'][1:]
        guid=block.xpath('.//input[@name="guid"]/@value')
        if not guid or not re.fullmatch(r'[A-Fa-f0-9]{16,64}',guid[0]):
            warnings.append('Нет корректного GUID у блока '+qid);continue
        cells=block.xpath('.//td[contains(concat(" ",normalize-space(@class)," ")," cell_0 ")]')
        if not cells:
            warnings.append('Нет условия у '+qid);continue
        condition=cells[0]
        if not text(condition):
            warnings.append('Пустое текстовое условие у '+qid)
        # Properties may be a sibling of qblock, not a descendant.
        prop=doc.xpath('//*[@id=$id]',id='i'+qid)
        metadata={}
        if prop:
            for row in prop[0].xpath('.//tr'):
                rc=row.xpath('./td')
                if len(rc)>=2:metadata[text(rc[0]).rstrip(':')]=text(rc[-1])
        paths=[]
        for path in condition.xpath('.//img/@src'):paths.append(urljoin(HOST+'/',path))
        # Legacy pictures are injected by ShowPictureQ* JavaScript calls.
        for path in re.findall(r'ShowPictureQ\w*\(\s*[\'"]([^\'"]+)',etree.tostring(block,encoding='unicode'),re.I):
            paths.append(urljoin(HOST+'/',path))
        paths=list(dict.fromkeys(p for p in paths if urlsplit(p).hostname=='ege.fipi.ru' and urlsplit(p).scheme=='https'))
        options=[]
        for row in block.xpath('.//table[contains(concat(" ",normalize-space(@class)," ")," distractors-table ")]//tr'):
            fields=row.xpath('.//input[starts-with(@name,"test")]');cells_opt=row.xpath('./td')
            if fields and len(cells_opt)>=3:
                options.append({'number':text(cells_opt[-2]),'text':text(cells_opt[-1]),'value':fields[0].attrib.get('value',''),'kind':fields[0].attrib.get('type','checkbox')})
        match_fields=[]
        for sel in block.xpath('.//table[contains(concat(" ",normalize-space(@class)," ")," answer-table ")]//select'):
            values=list(dict.fromkeys(v for v in sel.xpath('.//option/@value') if v not in ('','0')))
            match_fields.append({'name':sel.attrib.get('name',''),'values':values})
        themes=re.findall(r'(?<!\d)\d+\.\d+(?:\.\d+)?(?!\d)',metadata.get('КЭС',''))
        tasks.append({'id':guid[0].upper(),'qid':qid,'source':'fipi-bank','sourceUrl':source_url,'project':PROJECT,'condition':text(html.fromstring(clean_html(condition) or '<div></div>')),'conditionHtml':clean_html(condition),'metadata':metadata,'codes':themes,'options':options,'matchingFields':match_fields,'imageUrls':paths,'answer':None,'answerStatus':'not-published-in-page','examNumber':None,'modelYear':None})
    return {'total':total,'page':page,'pageSize':size,'tasks':tasks,'warnings':warnings,'rawSha256':hashlib.sha256(raw if isinstance(raw,bytes) else raw.encode()).hexdigest()}

class Fetcher:
    def __init__(self,delay=1.5,timeout=25):
        self.delay=delay;self.timeout=timeout;self.last=0
        self.opener=build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def get(self,url):
        parsed=urlsplit(url)
        if parsed.scheme!='https' or parsed.hostname!='ege.fipi.ru':raise ExportError('Сборщик работает только с официальным HTTPS-хостом ege.fipi.ru.')
        time.sleep(max(0,self.delay-(time.monotonic()-self.last)))
        req=Request(url,headers={'User-Agent':'ObshPersonalStudyExporter/1.0','Accept':'text/html,image/*;q=0.9,*/*;q=0.5'})
        try:
            with self.opener.open(req,timeout=self.timeout) as response:
                if urlsplit(response.url).hostname!='ege.fipi.ru':raise ExportError('Неожиданное перенаправление с официального хоста.')
                data=response.read(20*1024*1024+1)
                if len(data)>20*1024*1024:raise ExportError('Ответ превышает безопасный размер20МБ.')
                return data,response.headers.get('Content-Type','')
        except HTTPError as e:raise ExportError(f'HTTP {e.code} от ФИПИ; выгрузка остановлена, это не полный банк.') from e
        except (URLError,TimeoutError) as e:raise ExportError('Не удалось соединиться с ФИПИ: '+str(e)) from e
        finally:self.last=time.monotonic()

def assemble(pages:list[dict]):
    unique={};seen_pages=set();declared=set();warnings=[]
    for p in pages:
        if p['total'] is not None:declared.add(p['total'])
        if p['page'] is not None:
            if p['page'] in seen_pages:raise ExportError('Сервер повторил номер страницы; полнота не подтверждена.')
            seen_pages.add(p['page'])
        for t in p['tasks']:
            if t['id'] in unique:warnings.append('Повтор GUID '+t['id'])
            unique[t['id']]=t
        warnings+=p['warnings']
    if len(declared)>1:raise ExportError('Общее число заданий изменилось во время выгрузки. Повторите экспорт позднее.')
    total=next(iter(declared),None)
    contiguous=bool(seen_pages) and seen_pages==set(range(max(seen_pages)+1))
    complete=bool(total is not None and contiguous and len(unique)==total and not warnings)
    return {'format':'obsh-fipi-export','version':1,'fetchedAt':datetime.now(timezone.utc).isoformat(),'sourceUrl':HOST+'/bank/index.php?'+urlencode({'proj':PROJECT}),'declaredCount':total,'importedCount':len(unique),'pages':len(pages),'complete':complete,'warnings':warnings,'answersAvailable':sum(t.get('answer') is not None for t in unique.values()),'tasks':list(unique.values())}

def run(args):
    out=Path(args.output);(out/'pages').mkdir(parents=True,exist_ok=True);(out/'images').mkdir(exist_ok=True)
    fetch=Fetcher(args.delay,args.timeout);pages=[];report={'complete':False,'error':None,'pages':0,'importedCount':0}
    try:
        if args.html_dir:
            paths=sorted(Path(args.html_dir).glob('*.html'))
            if not paths:raise ExportError('В папке нет сохранённых HTML-страниц.')
            for p in paths:pages.append(parse_page(p.read_bytes(),HOST+'/bank/questions.php?'+urlencode({'proj':PROJECT})))
        else:
            page=0;page_count=None
            while page_count is None or page<page_count:
                if args.max_pages and page>=args.max_pages:break
                url=HOST+'/bank/questions.php?'+urlencode({'proj':PROJECT,'page':page,'pagesize':20})
                cache=out/'pages'/f'page-{page:05d}.html'
                if args.resume and cache.exists():raw=cache.read_bytes()
                else:raw,_=fetch.get(url);cache.write_bytes(raw)
                parsed=parse_page(raw,url)
                if parsed['total'] is None or parsed['pageSize'] is None:raise ExportError('Не удалось определить количество заданий: ответ не похож на страницу банка.')
                if parsed['page']!=page:raise ExportError('Номер страницы в ответе отличается от запрошенного.')
                if not parsed['tasks']:raise ExportError('Страница не содержит разобранных заданий. Проверьте формат HTML.')
                pages.append(parsed);page_count=(parsed['total']+parsed['pageSize']-1)//parsed['pageSize'];page+=1
                print(f'Страница {page}/{page_count}: {len(parsed["tasks"])} заданий',flush=True)
        bundle=assemble(pages)
        if args.images:
            urls=list(dict.fromkeys(u for t in bundle['tasks'] for u in t['imageUrls']))
            mapped={}
            for i,url in enumerate(urls):
                raw,mime=fetch.get(url)
                if not mime.lower().startswith('image/'):raise ExportError('Вместо изображения получен иной тип: '+mime)
                suffix=mimetypes.guess_extension(mime.split(';')[0]) or '.bin';name=hashlib.sha256(url.encode()).hexdigest()[:24]+suffix
                (out/'images'/name).write_bytes(raw);mapped[url]={'path':'images/'+name,'sha256':hashlib.sha256(raw).hexdigest(),'mime':mime.split(';')[0]}
                if (i+1)%20==0:print(f'Изображения {i+1}/{len(urls)}',flush=True)
            bundle['images']=mapped
        (out/'bank.json').write_text(json.dumps(bundle,ensure_ascii=False,indent=2))
        report={k:v for k,v in bundle.items() if k not in ['tasks','images']};report['imageCount']=len(bundle.get('images',{}))
        if not bundle['complete']:raise ExportError('Сохранена частичная выгрузка. Полнота не подтверждена.')
        print(f'Полная выгрузка: {bundle["importedCount"]} заданий. Ключи не предоставлены в HTML.',flush=True)
        return 0
    except Exception as e:
        report.update(complete=False,error=str(e),pages=len(pages),importedCount=len({t['id'] for p in pages for t in p['tasks']}))
        if pages:(out/'partial.json').write_text(json.dumps(assemble(pages),ensure_ascii=False,indent=2))
        print('Выгрузка не завершена: '+str(e),file=sys.stderr,flush=True)
        return 2
    finally:(out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--output',default='work/fipi-export');ap.add_argument('--delay',type=float,default=1.5);ap.add_argument('--timeout',type=int,default=25);ap.add_argument('--max-pages',type=int,default=0);ap.add_argument('--resume',action='store_true');ap.add_argument('--images',action='store_true');ap.add_argument('--html-dir');args=ap.parse_args()
    if args.delay<1 or args.timeout<1 or args.max_pages<0:ap.error('delay≥1, timeout≥1, max-pages≥0')
    sys.exit(run(args))
