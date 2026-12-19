
import networkx as nx


# =====================================================
# CREATE INFRASTRUCTURE DEPENDENCY NETWORK
# =====================================================

def create_infrastructure():

    graph = nx.DiGraph()

    # Facility details: Name, Category, Status
    facilities = [
        ("Power Station", "Energy", "Operational"),
        ("Water Treatment Plant", "Utilities", "Operational"),
        ("City Hospital", "Healthcare", "Operational"),
        ("Mobile Tower", "Telecom", "Operational"),
        ("Railway Station", "Transport", "Operational"),
        ("Emergency Centre", "Emergency", "Operational"),
        ("Food Storage Centre", "Food Supply", "Operational"),
        ("Data Centre", "Telecom", "Operational"),
        ("Sewage Treatment Plant", "Utilities", "Operational"),
        ("Fire Station", "Emergency", "Operational"),
        ("Police Station", "Emergency", "Operational"),
        ("Fuel Depot", "Energy", "Operational"),
        ("Airport", "Transport", "Operational"),
        ("School", "Education", "Operational"),
        ("Residential Area", "Public Services", "Operational")
    ]

    # Add infrastructure nodes with attributes
    for name, category, status in facilities:
        graph.add_node(
            name,
            category=category,
            status=status
        )

    # Dependency connections:
    # A -> B means B depends on A.

    dependencies = [

        # Power Station dependencies
        ("Power Station", "Water Treatment Plant"),
        ("Power Station", "City Hospital"),
        ("Power Station", "Mobile Tower"),
        ("Power Station", "Data Centre"),
        ("Power Station", "Railway Station"),
        ("Power Station", "Fuel Depot"),

        # Water Treatment Plant dependencies
        ("Water Treatment Plant", "City Hospital"),
        ("Water Treatment Plant", "Sewage Treatment Plant"),
        ("Water Treatment Plant", "Food Storage Centre"),
        ("Water Treatment Plant", "Residential Area"),

        # Fuel Depot dependencies
        ("Fuel Depot", "Fire Station"),
        ("Fuel Depot", "Police Station"),
        ("Fuel Depot", "Airport"),
        ("Fuel Depot", "Emergency Centre"),

        # Data Centre dependencies
        ("Data Centre", "Emergency Centre"),
        ("Data Centre", "Airport"),
        ("Data Centre", "Railway Station"),
        ("Data Centre", "Mobile Tower"),

        # Mobile Tower dependencies
        ("Mobile Tower", "Emergency Centre"),
        ("Mobile Tower", "Police Station"),
        ("Mobile Tower", "Fire Station"),
        ("Mobile Tower", "Residential Area"),

        # City Hospital dependencies
        ("City Hospital", "Emergency Centre"),
        ("City Hospital", "Residential Area"),

        # Railway Station dependencies
        ("Railway Station", "Food Storage Centre"),
        ("Railway Station", "Airport"),

        # Airport dependencies
        ("Airport", "Food Storage Centre"),

        # Fire Station dependencies
        ("Fire Station", "Residential Area"),
        ("Fire Station", "School"),

        # Police Station dependencies
        ("Police Station", "Residential Area"),
        ("Police Station", "School"),

        # Emergency Centre dependencies
        ("Emergency Centre", "Residential Area"),
        ("Emergency Centre", "City Hospital"),

        # Sewage Treatment Plant dependencies
        ("Sewage Treatment Plant", "Residential Area"),

        # Food Storage Centre dependencies
        ("Food Storage Centre", "Residential Area"),
        ("Food Storage Centre", "School"),

        # School dependencies
        ("School", "Residential Area")
    ]

    graph.add_edges_from(dependencies)

    return graph


# =====================================================
# SIMULATE INFRASTRUCTURE FAILURE
# =====================================================

def simulate_failure(failed_facility):

    graph = create_infrastructure()

    # Validate facility
    if failed_facility not in graph:

        return {
            "error": "Infrastructure facility not found"
        }

    # Find all downstream affected facilities
    affected = sorted(
        nx.descendants(graph, failed_facility)
    )

    return {
        "failed": failed_facility,
        "affected": affected,
        "total_affected": len(affected),
        "total_facilities": graph.number_of_nodes()
    }


# =====================================================
# IDENTIFY MOST CRITICAL INFRASTRUCTURE
# =====================================================

def find_critical_facilities():

    graph = create_infrastructure()

    criticality = {}

    # Calculate downstream reachability
    for node in graph.nodes:

        criticality[node] = len(
            nx.descendants(graph, node)
        )

    # Sort by criticality score
    ranked = sorted(
        criticality.items(),
        key=lambda item: (-item[1], item[0])
    )

    return ranked


# =====================================================
# GET ALL INFRASTRUCTURE FACILITY DETAILS
# =====================================================

def get_all_facilities():

    graph = create_infrastructure()

    facilities = []

    for name, data in graph.nodes(data=True):

        facilities.append({
            "name": name,
            "category": data["category"],
            "status": data["status"]
        })

    return facilities


# =====================================================
# TESTING
# =====================================================

if __name__ == "__main__":

    print("\nINFRASTRUCTURE FAILURE SIMULATION")

    result = simulate_failure("Data Centre")

    print(result)

    print("\nCRITICAL INFRASTRUCTURE RANKING")

    for name, score in find_critical_facilities():
        print(f"{name}: {score}")

    print("\nTOTAL FACILITIES:", len(get_all_facilities()))
