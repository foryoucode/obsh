"""Synthetic fixtures only: these are not official FIPI assignments."""
import importlib.util,unittest
from pathlib import Path
path=Path(__file__).resolve().parents[2]/'scripts/fipi_export.py'
spec=importlib.util.spec_from_file_location('fipi_export',path);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)

def fixture(page=0,total=1,size=20,guid='A'*32,qid='ABC123',encoding='utf-8'):
 doc=f'''<html><head><meta charset="{encoding}"></head><body><script>parent.setQCount({total},{page},{size});</script>
 <div class="qblock" id="q{qid}"><table><tr><td class="cell_0"><p>Синтетический пример для проверки парсера, не задание ФИПИ.</p><table><tr><td>А)</td><td>Объект</td></tr></table><script>ShowPictureQ('resources/example.png');</script><img src="/resources/visible.png" onerror="alert(1)"><a href="javascript:alert(1)">текст</a></td></tr></table>
 <table class="distractors-table"><tr><td><input name="test1" type="checkbox" value="1"></td><td>1)</td><td>Первый вариант</td></tr><tr><td><input name="test2" type="checkbox" value="2"></td><td>2)</td><td>Второй вариант</td></tr></table>
 <form><input type="hidden" name="guid" value="{guid}"></form></div>
 <div id="i{qid}"><table><tr><td class="param-name">КЭС:</td><td><div>1.5</div><div>4.3</div></td></tr><tr><td class="param-name">Тип ответа:</td><td>Краткий</td></tr></table></div></body></html>'''
 return doc.encode(encoding)
URL=mod.HOST+'/bank/questions.php?proj='+mod.PROJECT
class ExportTests(unittest.TestCase):
 def test_extracts_condition_metadata_and_distinct_ids(self):
  result=mod.parse_page(fixture(),URL);self.assertEqual(result['total'],1);task=result['tasks'][0]
  self.assertEqual(task['qid'],'ABC123');self.assertEqual(task['id'],'A'*32);self.assertEqual(task['codes'],['1.5','4.3']);self.assertEqual(task['options'][1]['text'],'Второй вариант')
  self.assertIsNone(task['answer']);self.assertIsNone(task['examNumber']);self.assertEqual(task['answerStatus'],'not-published-in-page')
 def test_drops_executable_markup_but_keeps_table_and_official_images(self):
  task=mod.parse_page(fixture(),URL)['tasks'][0];markup=task['conditionHtml']
  self.assertNotIn('<script',markup);self.assertNotIn('onerror',markup);self.assertNotIn('javascript:',markup);self.assertNotIn('ShowPictureQ',task['condition']);self.assertIn('<table',markup)
  self.assertEqual(set(task['imageUrls']),{mod.HOST+'/resources/example.png',mod.HOST+'/resources/visible.png'})
 def test_decodes_legacy_cp1251(self):
  task=mod.parse_page(fixture(encoding='cp1251'),URL)['tasks'][0];self.assertIn('Синтетический',task['condition']);self.assertEqual(task['codes'],['1.5','4.3'])
 def test_fullness_requires_unique_count_and_contiguous_pages(self):
  first=mod.parse_page(fixture(page=0,total=2,size=1),URL);second=mod.parse_page(fixture(page=1,total=2,size=1,guid='B'*32,qid='DEF456'),URL)
  result=mod.assemble([first,second]);self.assertTrue(result['complete']);self.assertEqual(result['importedCount'],2);self.assertEqual(result['answersAvailable'],0)
  self.assertFalse(mod.assemble([first])['complete']);self.assertFalse(mod.assemble([second])['complete'])
 def test_duplicates_or_changed_total_cannot_be_called_full_export(self):
  first=mod.parse_page(fixture(page=0,total=2,size=1),URL);second=mod.parse_page(fixture(page=1,total=2,size=1),URL)
  self.assertFalse(mod.assemble([first,second])['complete'])
  with self.assertRaises(mod.ExportError):mod.assemble([first,first])
  second['total']=3
  with self.assertRaises(mod.ExportError):mod.assemble([first,second])
 def test_error_pages_do_not_produce_assignments(self):
  result=mod.parse_page(b'upstream connect error or disconnect/reset before headers',URL)
  self.assertEqual(result['tasks'],[]);self.assertIsNone(result['total']);self.assertFalse(mod.assemble([result])['complete'])
if __name__=='__main__':unittest.main()
