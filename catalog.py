import json,requests,re,concurrent.futures
def walk(x):
 if isinstance(x,list):
  for y in x:yield from walk(y)
 if isinstance(x,dict):
  yield x
  for y in x.values():yield from walk(y)
