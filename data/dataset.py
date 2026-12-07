
from datasets import load_dataset

DATASET_NAME = "mispeech/speechocean762"


def load_speechocean():
    dataset = load_dataset(DATASET_NAME)

    print("Dataset loaded successfully!")

    for split in dataset:
        print(f"\n{split}: {len(dataset[split])} samples")
        print("Columns:", dataset[split].column_names)

    return dataset


if __name__ == "__main__":
    dataset = load_speechocean()

    sample = dataset["train"][0]

    print("\nSample transcript:", sample["text"])
    print("Sample scores:")
    print("Accuracy:", sample["accuracy"])
    print("Fluency:", sample["fluency"])
    print("Prosodic:", sample["prosodic"])
    print("Total:", sample["total"])
