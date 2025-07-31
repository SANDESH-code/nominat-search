from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import os
import json
import math

def get_distance(lat1, lon1, lat2, lon2):
    R = 6371
    dLat = math.radians(lat2 - lat1)
    dLon = math.radians(lon2 - lon1)
    a = math.sin(dLat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dLon / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

@csrf_exempt
def atms_api(request):
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    geojson_path = os.path.join(base_dir, '..', 'frontend', 'src', 'assets', 'atms.geojson')
    with open(geojson_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    features = data['features']
    lat = request.GET.get('lat')
    lng = request.GET.get('lng')
    dist = request.GET.get('distance')
    if lat and lng and dist:
        lat = float(lat)
        lng = float(lng)
        dist = float(dist)
        filtered = []
        for feat in features:
            lon2, lat2 = feat['geometry']['coordinates']
            if get_distance(lat, lng, lat2, lon2) <= dist:
                filtered.append(feat)
        features = filtered[:200]
    else:
        features = features[:200]
    return JsonResponse({'type': 'FeatureCollection', 'features': features})
