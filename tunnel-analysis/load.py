from abc import ABC, abstractmethod
import requests
import json

class Adapter(ABC):
    @abstractmethod
    def load(self, path: str):
        pass


class ChannelsDB_parser(Adapter):
    def load(self, path: str) -> dict:
        response = requests.get(path, timeout=30)
        response.raise_for_status()

        data = response.json()

        result = {"tunnels": []}

        channels = data["Channels"]["ReviewedChannels_MOLE"]

        for channel in channels:
            tunnel = {
                "id": channel["Id"],
                "points": []
            }

            for point in channel["Profile"]:
                tunnel["points"].append({
                    "x": point["X"],
                    "y": point["Y"],
                    "z": point["Z"],
                    "radius": point["Radius"]
                })

            result["tunnels"].append(tunnel)

        return result



url = "https://channelsdb2.biodata.ceitec.cz/api/channels/pdb/1ymg"

parser = ChannelsDB_parser()

geometry_data = parser.load(url)

print(geometry_data)

with open("tunnels.json", "w") as file:
    json.dump(geometry_data, file, indent=4)
        
                
                