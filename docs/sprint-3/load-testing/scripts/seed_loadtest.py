"""Seed only the local Story Machine API. Requires requests."""
import csv
import json
from pathlib import Path
from uuid import uuid4
import requests

BASE = 'http://localhost:4563/api/v1'
OUT = Path(__file__).resolve().parent / 'loadtest-data'
PASSWORD = 'LoadTest!2026'
RUN = uuid4().hex[:8]


def call(method, path, token=None, expected=200, **kwargs):
    headers = {'Authorization': f'Bearer {token}'} if token else {}
    response = requests.request(method, BASE + path, headers=headers,
                                timeout=30, allow_redirects=False, **kwargs)
    if response.status_code != expected:
        raise RuntimeError(f'{method} {path}: {response.status_code} {response.text[:1000]}')
    result = response.json()
    if result.get('success') is not True:
        raise RuntimeError(f'{method} {path}: {result}')
    return result['data']


def script(chapter, revision=0):
    lines = []
    for i in range(40):
        lines.append({'line_id': i, 'prose': {'text': {'words':
            f'Chapter {chapter}. Scene {i+1}. Revision {revision}. The travelers followed the lantern through the silent forest.'.split()}}})
    lines.append({'line_id': len(lines), 'end': True})
    return {'flags': {}, 'variables': [], 'lines': lines}


def write_csv(name, rows):
    with (OUT / name).open('w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def main():
    OUT.mkdir(exist_ok=True)
    readers, writers, accounts = [], [], []
    for i in range(1, 6):
        username = f'lt_{RUN}_{i}'
        email = f'{username}@example.com'
        user = call('POST', '/user', expected=201, json={
            'email': email, 'username': username, 'password': PASSWORD})
        login = call('POST', '/auth/login', json={'email': email, 'password': PASSWORD})
        token = login['accessToken']
        accounts.append(token)
        for j in range(1, 6):
            published = j < 5
            title = f'Load test {RUN} - Writer {i} Story {j}'
            story = call('POST', '/story', token, expected=201, json={
                'title': title, 'description': 'An interactive forest adventure.'})
            sid = story['_id']
            chapters = []
            for k in range(1, 4):
                chapter = call('POST', f'/story/{sid}/chapter', token, expected=201,
                               json={'chapter_name': f'Chapter {k}', 'story': script(k)})
                chapters.append(chapter['chapter_id'])
            source = '\n\n'.join(['The travelers followed the lantern through the silent forest.'] * 40) + '\nEND\n'
            call('PUT', f'/story/{sid}/file', token,
                 files={'file': ('draft.txt', source.encode(), 'text/plain')})
            if published:
                call('PATCH', f'/story/{sid}', token, json={'status': 'published'})
                readers.extend({'storyId': sid, 'chapterId': cid} for cid in chapters)
            else:
                writers.append({'email': email, 'password': PASSWORD, 'authorId': user['_id'],
                                'draftStoryId': sid, 'draftChapterId': chapters[0]})
            print(f'Created {title} ({"published" if published else "draft"})', flush=True)
    for i, row in enumerate(readers[::3]):
        for j in range(3 if i < 10 else 2):
            call('POST', f'/story/{row["storyId"]}/comment', accounts[(i+j)%5], expected=201,
                 json={'text': f'Enjoyed the adventure! Test comment {j+1}.'})
    write_csv('readers.csv', readers)
    write_csv('writers.csv', writers)
    (OUT / 'draft.txt').write_text(source, encoding='utf-8')
    (OUT / 'chapter-script.json').write_text(json.dumps(script(1, 1), indent=2), encoding='utf-8')
    print(f'Finished: 5 users, 20 published stories, 5 drafts, 75 chapters, 50 comments. Files: {OUT}')


if __name__ == '__main__':
    main()
