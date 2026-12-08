import json

with open('rag_data/golden-dataset.json', 'r', encoding='utf-8') as f:
    golden = json.load(f)

with open('rag_data/vectors.json', 'r', encoding='utf-8') as f:
    vectors = json.load(f)

with open('library/metadata/knowledge-nodes.json', 'r', encoding='utf-8') as f:
    nodes = json.load(f)

# Build lookup by source for vectors
vec_by_source = {}
for v in vectors:
    src = v.get('metadata', {}).get('source', '')
    if src not in vec_by_source:
        vec_by_source[src] = v

# Build lookup by id for knowledge nodes
node_by_id = {}
for n in nodes:
    node_by_id[n.get('id', '')] = n

print('=== Tag Analysis for Golden Dataset Queries ===')
print()
print('Queries where NO tag match occurs:')
print()

no_match = []
for g in golden:
    expected = g['expected']
    query = g['query']
    v = vec_by_source.get(expected)
    if not v:
        continue
    
    tag_str = v.get('metadata', {}).get('tags', '')
    tag_list = [t.strip().lower() for t in tag_str.split(',') if t.strip()]
    
    q_terms = query.lower().split()
    key_terms = [t for t in q_terms if len(t) > 3]
    
    # Check if any key term is a substring of any tag or vice versa
    tag_matches = []
    for kt in key_terms:
        for tag in tag_list:
            if kt in tag or tag in kt:
                tag_matches.append((kt, tag))
                break
    
    node = node_by_id.get(expected)
    node_tags = node.get('tags', []) if node else []
    
    if not tag_matches:
        no_match.append(g)
        print('QUERY: ' + query)
        print('  Expected: ' + expected)
        print('  Key terms: ' + str(key_terms))
        print('  Vector tags: ' + str(tag_list[:8]))
        print('  Node tags: ' + str(node_tags[:8]))
        print('  Suggested tags to add: ' + str(key_terms))
        print()

print()
print('=== Summary ===')
print('Queries without tag match: ' + str(len(no_match)))
print('Total golden queries: ' + str(len(golden)))
print()

# Generate tag suggestions
print('=== Tag addition plan ===')
for g in no_match:
    expected = g['expected']
    query = g['query']
    q_terms = query.lower().split()
    key_terms = [t for t in q_terms if len(t) > 3]
    print('Source: ' + expected)
    print('  Query: ' + query)
    print('  Add tags: ' + str(key_terms))
