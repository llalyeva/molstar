
#GeometryContainer class for storing geo objects and classfication
# e.g -  [id: 1, name: plane :plane class objects, id: 2, name: point  ]
class GeometryContainer:
    def __init__(self):
        self.primitives = {}

    def add_primitive(self,object):
        self.primitives[object.id] = object


class Point:
    def __init__(self,
                 id:int, 
                 name: str,
                   x:float,
                   y:float,
                   z:float,
                   radius: float):
        
        self.id = id
        self.name = name
        
        self.x = x
        self.y = y
        self.z = z
        self.radius = radius


p = Point(1,'point',2,3,4,5)

g_c = GeometryContainer()

g_c.add_primitive(p)

for key, value in g_c.primitives.items():
    print(key, value.__dict__)

